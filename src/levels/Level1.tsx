import { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Activity,
  ArrowDown,
  ArrowRight,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Minus,
  Plus,
  RotateCcw,
  Zap,
} from 'lucide-react';
import NaiaDialogue from '../components/NaiaDialogue';
import { useNaiaHints, useStationNaiaDock } from '../components/NaiaContext';
import TechTerm from '../components/TechTerm';
import LevelHeader from '../components/LevelHeader';
import LevelShell from '../components/LevelShell';
import MissionWorkspace from '../components/MissionWorkspace';
import LevelSuccessCard from '../components/LevelSuccessCard';
import Collapsible from '../components/Collapsible';
import { soundManager } from '../utils/soundManager';
import { formatAgentAddress } from '../utils/agentName';
import { useErrorFeedback } from '../utils/useErrorFeedback';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '../utils/motion';
import {
  LEVEL1_DIRECT_COOLING_LITERS,
  LEVEL1_DIRECT_COOLING_PCT,
  LEVEL1_ELECTRICITY_LITERS,
  LEVEL1_ELECTRICITY_PCT,
  LEVEL1_MAX_INPUT_ML,
  LEVEL1_SESSION_IMAGES,
  LEVEL1_SESSION_LITERS,
  LEVEL1_SLIDER_MAX_ML,
  clampDoserMl,
  evaluateLevel1Calibration,
  getWaterVolumeEquivalent,
  isLevel1ConversionValid,
} from '../utils/instrumentMath';

const BATCH_GRID_IMG = '/v2/instruments/level1-batch-grid.webp';
const SINGLE_IMAGE_IMG = '/v2/instruments/level1-single-image.webp';
const TANK_18L_IMG = '/v2/instruments/level1-water-jug-18l.webp';
const VIAL_ML_IMG = '/v2/instruments/level1-vial-ml.webp';

type IntroPhase = 'batch' | 'extracting' | 'extracted';
type FlightRect = { left: number; top: number; width: number; height: number };

export default function Level1({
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
  const [waterAmount, setWaterAmount] = useState<number>(0);
  const [inputDraft, setInputDraft] = useState<string>('');
  const [hoveredBreakdown, setHoveredBreakdown] = useState<'direct' | 'indirect' | null>(null);
  const [showConversionHelper, setShowConversionHelper] = useState(false);
  const [conversionDraft, setConversionDraft] = useState('');
  const { errorMsg, isErrorFlash, triggerError, clearError } = useErrorFeedback();
  const [lastVerdict, setLastVerdict] = useState<'idle' | 'ok' | 'over' | 'under'>('idle');
  const [isSuccess, setIsSuccess] = useState(false);
  const [hasScored, setHasScored] = useState(false);

  const prefersReducedMotion = Boolean(useReducedMotion());
  const [introPhase, setIntroPhase] = useState<IntroPhase>(() =>
    prefersReducedMotion ? 'extracted' : 'batch'
  );
  const [catFlight, setCatFlight] = useState<{ from: FlightRect; to: FlightRect } | null>(null);
  const [batchMosaicFlight, setBatchMosaicFlight] = useState<{
    from: FlightRect;
    to: FlightRect;
  } | null>(null);
  const [isFlightLanding, setIsFlightLanding] = useState(false);
  const [isExtractHovered, setIsExtractHovered] = useState(false);

  const catTileRef = useRef<HTMLButtonElement | null>(null);
  const introMosaicRef = useRef<HTMLDivElement | null>(null);
  const pendingSourceRectRef = useRef<FlightRect | null>(null);
  const pendingMosaicSourceRectRef = useRef<FlightRect | null>(null);
  const extractedHeroRef = useRef<HTMLDivElement | null>(null);
  const finalMosaicRef = useRef<HTMLDivElement | null>(null);
  const flightFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const landingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasLandedRef = useRef(false);

  const stationDock = useStationNaiaDock();
  const agentAddress = formatAgentAddress(useNaiaHints()?.nickname);
  const onSolvedStateChangeRef = useRef(onSolvedStateChange);
  onSolvedStateChangeRef.current = onSolvedStateChange;

  useEffect(() => {
    onSolvedStateChangeRef.current?.(isSuccess);
  }, [isSuccess]);

  const finishExtraction = useCallback(() => {
    if (flightFallbackTimerRef.current) {
      clearTimeout(flightFallbackTimerRef.current);
      flightFallbackTimerRef.current = null;
    }
    if (landingTimerRef.current) {
      clearTimeout(landingTimerRef.current);
      landingTimerRef.current = null;
    }
    hasLandedRef.current = false;
    pendingSourceRectRef.current = null;
    pendingMosaicSourceRectRef.current = null;
    setIsFlightLanding(false);
    setCatFlight(null);
    setBatchMosaicFlight(null);
    setIntroPhase('extracted');
  }, []);

  const handleFlightArrived = useCallback(() => {
    if (hasLandedRef.current) return;
    hasLandedRef.current = true;
    setIsFlightLanding(true);
    if (landingTimerRef.current) {
      clearTimeout(landingTimerRef.current);
    }
    landingTimerRef.current = setTimeout(finishExtraction, 120);
  }, [finishExtraction]);

  useEffect(() => {
    return () => {
      if (flightFallbackTimerRef.current) {
        clearTimeout(flightFallbackTimerRef.current);
        flightFallbackTimerRef.current = null;
      }
      if (landingTimerRef.current) {
        clearTimeout(landingTimerRef.current);
        landingTimerRef.current = null;
      }
    };
  }, []);

  useLayoutEffect(() => {
    if (introPhase !== 'extracting') return;

    const from = pendingSourceRectRef.current;
    const targetEl = extractedHeroRef.current;

    if (!from || !targetEl || prefersReducedMotion) {
      finishExtraction();
      return;
    }

    const toRect = targetEl.getBoundingClientRect();
    setCatFlight({
      from,
      to: {
        left: toRect.left,
        top: toRect.top,
        width: toRect.width,
        height: toRect.height,
      },
    });

    const mosaicFrom = pendingMosaicSourceRectRef.current;
    const mosaicTargetEl = finalMosaicRef.current;
    if (mosaicFrom && mosaicTargetEl) {
      const mosaicToRect = mosaicTargetEl.getBoundingClientRect();
      setBatchMosaicFlight({
        from: mosaicFrom,
        to: {
          left: mosaicToRect.left,
          top: mosaicToRect.top,
          width: mosaicToRect.width,
          height: mosaicToRect.height,
        },
      });
    } else {
      setBatchMosaicFlight(null);
    }

    if (flightFallbackTimerRef.current) {
      clearTimeout(flightFallbackTimerRef.current);
    }
    flightFallbackTimerRef.current = setTimeout(() => {
      finishExtraction();
    }, 1100);

    return () => {
      if (flightFallbackTimerRef.current) {
        clearTimeout(flightFallbackTimerRef.current);
        flightFallbackTimerRef.current = null;
      }
    };
  }, [introPhase, prefersReducedMotion, finishExtraction]);

  const handleStartExtraction = useCallback(() => {
    if (introPhase !== 'batch' || stationDock?.isLocked) return;
    soundManager.playInspect();
    setIsExtractHovered(false);
    hasLandedRef.current = false;

    if (prefersReducedMotion || !catTileRef.current) {
      setIntroPhase('extracted');
      return;
    }

    const rect = catTileRef.current.getBoundingClientRect();
    pendingSourceRectRef.current = {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };

    if (introMosaicRef.current) {
      const mosaicRect = introMosaicRef.current.getBoundingClientRect();
      pendingMosaicSourceRectRef.current = {
        left: mosaicRect.left,
        top: mosaicRect.top,
        width: mosaicRect.width,
        height: mosaicRect.height,
      };
    } else {
      pendingMosaicSourceRectRef.current = null;
    }

    setIsFlightLanding(false);
    setIntroPhase('extracting');
  }, [introPhase, stationDock?.isLocked, prefersReducedMotion]);

  const handleReplayIntro = useCallback(() => {
    if (isSuccess || prefersReducedMotion) return;
    soundManager.playClick();
    setShowConversionHelper(false);
    setIsExtractHovered(false);
    hasLandedRef.current = false;
    setIsFlightLanding(false);
    setCatFlight(null);
    setBatchMosaicFlight(null);
    pendingSourceRectRef.current = null;
    pendingMosaicSourceRectRef.current = null;
    setIntroPhase('batch');
  }, [isSuccess, prefersReducedMotion]);

  const isConversionValid = isLevel1ConversionValid(conversionDraft);

  const applyWaterAmount = useCallback(
    (nextRaw: number) => {
      const clamped = clampDoserMl(nextRaw, 0, LEVEL1_MAX_INPUT_ML);
      setWaterAmount(clamped);
      setInputDraft(clamped > 0 ? String(clamped) : '');
      setLastVerdict('idle');
      clearError();
    },
    [clearError]
  );

  const handleStep = useCallback(
    (delta: number) => {
      if (isSuccess) return;
      soundManager.playClick();
      applyWaterAmount(waterAmount + delta);
    },
    [isSuccess, waterAmount, applyWaterAmount]
  );

  const handleInputChange = (raw: string) => {
    if (isSuccess) return;
    const digitsOnly = raw.replace(/[^\d]/g, '').slice(0, 3);
    setInputDraft(digitsOnly);
    const parsed = digitsOnly === '' ? 0 : clampDoserMl(Number.parseInt(digitsOnly, 10));
    setWaterAmount(parsed);
    setLastVerdict('idle');
    clearError();
  };

  const handleValidate = useCallback(() => {
    if (waterAmount <= 0 || isSuccess) return;
    const verdict = evaluateLevel1Calibration(waterAmount);
    setLastVerdict(verdict.status);
    if (verdict.isCorrect) {
      clearError();
      setShowConversionHelper(false);
      setIsSuccess(true);
      soundManager.playSuccess();
      if (!hasScored) {
        setHasScored(true);
        onScoreUpdate(100, 0);
      }
    } else {
      triggerError(
        verdict.errorMessage ??
          'Estimation incohérente avec le relevé de 18 L pour 1 500 images.'
      );
      onMistake?.();
    }
  }, [waterAmount, isSuccess, clearError, hasScored, onScoreUpdate, triggerError, onMistake]);

  const cylinderFillPct =
    waterAmount <= 0
      ? 0
      : Math.max(4, Math.min(100, Math.round((waterAmount / LEVEL1_SLIDER_MAX_ML) * 1000) / 10));
  const volumeEquivalent = getWaterVolumeEquivalent(waterAmount);

  const formattedDirectLiters = LEVEL1_DIRECT_COOLING_LITERS.toLocaleString('fr-FR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const formattedIndirectLiters = LEVEL1_ELECTRICITY_LITERS.toLocaleString('fr-FR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  const isBatchIntro = introPhase === 'batch';
  const isExtracting = introPhase === 'extracting';

  const renderWaterBreakdown = () => (
    <div className="flex-1 min-w-0 flex flex-col justify-center">
      <div className="flex items-baseline gap-2 mb-1.5">
        <span className="font-display text-3xl sm:text-[34px] font-bold tracking-tight text-cyan-300 tabular-nums leading-none">
          {LEVEL1_SESSION_LITERS}
        </span>
        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-200/90 whitespace-nowrap">
          Litres (total)
        </span>
      </div>

      {/* Segmented Direct vs Indirect Bar */}
      <div
        className="w-full h-2 rounded-full bg-slate-900/95 p-[1.5px] flex gap-1 mb-2 border border-white/[0.07]"
        role="img"
        aria-label={`Répartition exacte : ${LEVEL1_DIRECT_COOLING_PCT} % refroidissement direct (${formattedDirectLiters} L) et ${LEVEL1_ELECTRICITY_PCT} % électricité des centrales (${formattedIndirectLiters} L)`}
      >
        <div
          onMouseEnter={() => setHoveredBreakdown('direct')}
          onMouseLeave={() => setHoveredBreakdown(null)}
          style={{ width: `${LEVEL1_DIRECT_COOLING_PCT}%` }}
          className={`h-full rounded-l-full bg-cyan-400 transition-opacity duration-150 ${
            hoveredBreakdown === 'indirect' ? 'opacity-45' : 'opacity-100'
          }`}
        />
        <div
          onMouseEnter={() => setHoveredBreakdown('indirect')}
          onMouseLeave={() => setHoveredBreakdown(null)}
          style={{ width: `${LEVEL1_ELECTRICITY_PCT}%` }}
          className={`h-full rounded-r-full bg-amber-400 transition-opacity duration-150 ${
            hoveredBreakdown === 'direct' ? 'opacity-45' : 'opacity-100'
          }`}
        />
      </div>

      {/* Exact Numeric Breakdown Rows */}
      <div className="space-y-1 text-xs">
        <div
          onMouseEnter={() => setHoveredBreakdown('direct')}
          onMouseLeave={() => setHoveredBreakdown(null)}
          className={`flex items-center justify-between gap-2 rounded-md px-1.5 py-0.5 -mx-1.5 transition-colors ${
            hoveredBreakdown === 'direct' ? 'bg-cyan-400/10' : ''
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-[2px] bg-cyan-400 shrink-0"
            />
            <span className="text-slate-200 truncate">
              <TechTerm term="Refroidissement">Refroidissement direct</TechTerm>
            </span>
          </div>
          <span className="font-mono font-semibold text-cyan-200 tabular-nums whitespace-nowrap shrink-0">
            {LEVEL1_DIRECT_COOLING_PCT} % ({formattedDirectLiters} L)
          </span>
        </div>

        <div
          onMouseEnter={() => setHoveredBreakdown('indirect')}
          onMouseLeave={() => setHoveredBreakdown(null)}
          className={`flex items-center justify-between gap-2 rounded-md px-1.5 py-0.5 -mx-1.5 transition-colors ${
            hoveredBreakdown === 'indirect' ? 'bg-amber-400/10' : ''
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <Zap className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" />
            <span className="text-slate-200 truncate">
              <TechTerm term="Eau indirecte">Électricité (centrales)</TechTerm>
            </span>
          </div>
          <span className="font-mono font-semibold text-amber-300 tabular-nums whitespace-nowrap shrink-0">
            {LEVEL1_ELECTRICITY_PCT} % ({formattedIndirectLiters} L)
          </span>
        </div>
      </div>
    </div>
  );

  const content = (
    <>
      {!diegeticMode && <LevelHeader level={1} icon={Calculator} />}

      {diegeticMode ? (
        <NaiaDialogue
          variant="minimal"
          message={
            <>
              Première étape, {agentAddress} : avant de brider HYDRA, mesurons précisément sa consommation
              d&apos;eau. Ce relevé indique le volume pompé pour générer des images haute
              définition par <TechTerm term="IA Générative">IA générative</TechTerm>.
            </>
          }
          reaction={errorMsg ? { message: errorMsg, emotion: 'alert' } : null}
          successFeedback={
            isSuccess
              ? {
                  title: 'RELEVÉ VALIDÉ · 12 mL / IMAGE',
                  message: (
                    <>
                      Exactement : 18 000 mL ÷ 1 500 = 12 mL par image HD (eau directe de{' '}
                      <TechTerm term="Refroidissement">refroidissement</TechTerm> et{' '}
                      <TechTerm term="Eau indirecte">eau indirecte</TechTerm> des centrales
                      électriques). Multiplié par des milliards de{' '}
                      <TechTerm term="Requête">requêtes</TechTerm>, l&apos;impact devient colossal
                      ! Ce premier relevé est bouclé : tu peux revenir dans la salle pour explorer
                      la suite.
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
                Première étape, {agentAddress} : avant de brider HYDRA, mesurons précisément sa consommation
                d&apos;eau. Ce relevé indique le volume pompé pour générer des images haute
                définition par <TechTerm term="IA Générative">IA générative</TechTerm>.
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
        className={diegeticMode ? 'flex-1 flex flex-col' : ''}
        bodyClassName={
          diegeticMode && (isSuccess || isBatchIntro)
            ? 'flex-1 flex flex-col justify-center'
            : ''
        }
        hydra={
          diegeticMode
            ? null
            : {
                status: 'hostile',
                message:
                  'Génération HD en continu : 1 500 images/session. Empreinte hydrique totale : 18 L sur le réseau potable et les centrales.',
              }
        }
        objective={
          <>
            Calculez le coût en eau d&apos;
            <strong className="text-white">une image HD</strong> en{' '}
            <strong className="text-cyan-300">millilitres (mL)</strong> à partir du relevé de
            session ci-dessous.
          </>
        }
      >
        <div
          data-testid="level1-telemetry-tablet"
          className="space-y-2 text-slate-200"
        >
          {/* Top Telemetry Log Header Bar + Collapsible Symbolic Scratchpad */}
          <div className="rounded-xl border border-cyan-500/25 bg-[#08131d]/90 shadow-[inset_0_1px_0_rgba(103,232,249,0.08)] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                <Activity className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.1em] text-cyan-300">
                  Journal <TechTerm term="Télémétrie">télémétrique</TechTerm> · Session #S1-GPU
                </span>
                <span aria-hidden="true" className="hidden sm:inline text-slate-600 font-mono text-xs">
                  ·
                </span>
                <span className="hidden sm:inline font-mono text-[10.5px] text-slate-400">
                  Cluster HYDRA-01
                </span>
                <span aria-hidden="true" className="hidden sm:inline text-slate-600 font-mono text-xs">
                  ·
                </span>
                <span className="hidden sm:inline font-mono text-[10.5px] font-semibold text-sky-300 tabular-nums">
                  100 % complété
                </span>
              </div>

              {isBatchIntro ? (
                <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-cyan-300/90 whitespace-nowrap shrink-0">
                  Étape 1/2 · Relevé du lot
                </span>
              ) : (
                !isSuccess && (
                  <div className="flex items-center gap-3 shrink-0">
                    {!prefersReducedMotion && !isBatchIntro && (
                      <button
                        type="button"
                        onClick={handleReplayIntro}
                        disabled={isExtracting}
                        data-testid="level1-replay-intro-btn"
                        title="Revoir l'extraction d'une image du lot"
                        className={`inline-flex items-center gap-1 text-[11px] font-mono font-medium text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap ${
                          isExtracting
                            ? 'opacity-0 pointer-events-none'
                            : 'opacity-100 transition-opacity duration-200'
                        }`}
                      >
                        <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>Revoir</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playClick();
                        setShowConversionHelper((prev) => !prev);
                      }}
                      aria-expanded={showConversionHelper}
                      data-testid="conversion-helper-toggle"
                      className={`inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        showConversionHelper
                          ? 'text-amber-300 hover:text-amber-200'
                          : 'text-cyan-300 hover:text-cyan-200'
                      }`}
                    >
                      <Calculator className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {showConversionHelper ? 'Masquer le brouillon' : 'Brouillon de calcul'}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-200 ease-out ${
                          showConversionHelper ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                )
              )}
            </div>

            <Collapsible isOpen={showConversionHelper && !isSuccess && !isBatchIntro}>
              <div
                data-testid="conversion-helper-panel"
                className="px-3 py-2 bg-[#0c1622] border-t border-cyan-500/20 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs font-mono"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                    1 L = 1 000 mL
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    |
                  </span>
                  <span className="text-slate-200 tabular-nums whitespace-nowrap">18 L =</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={conversionDraft}
                    onChange={(e) => setConversionDraft(e.target.value.replace(/[^\d\s]/g, ''))}
                    placeholder="?"
                    aria-label="Conversion de 18 litres en millilitres"
                    data-testid="conversion-draft-input"
                    className={`w-24 px-2 py-0.5 rounded-md bg-slate-950/90 border text-center font-bold tabular-nums focus:outline-none transition-colors ${
                      isConversionValid
                        ? 'border-emerald-400 text-emerald-300'
                        : conversionDraft.length > 0
                        ? 'border-amber-400/60 text-amber-200'
                        : 'border-cyan-400/35 text-white focus:border-cyan-300'
                    }`}
                  />
                  <span className="text-cyan-200 font-bold">mL</span>
                  <AnimatePresence>
                    {isConversionValid && (
                      <motion.span
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.5, opacity: 0 }}
                        transition={SPRING_SNAPPY}
                        className="inline-flex shrink-0"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>

                <div className="flex items-center gap-1.5 text-[11.5px] tabular-nums whitespace-nowrap">
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                  <AnimatePresence mode="wait" initial={false}>
                    {isConversionValid ? (
                      <motion.span
                        key="conv-valid"
                        initial={{ opacity: 0, y: 2 }}
                        animate={{
                          opacity: 1,
                          y: 0,
                          transition: { duration: 0.18, ease: EASE_OUT_EXPO },
                        }}
                        exit={{ opacity: 0 }}
                        className="text-emerald-300"
                      >
                        <strong className="text-white">18 000 mL</strong> ÷ 1 500 ={' '}
                        <strong className="text-emerald-200">? mL / img</strong>
                      </motion.span>
                    ) : (
                      <motion.span
                        key="conv-pending"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1, transition: { duration: 0.14 } }}
                        exit={{ opacity: 0 }}
                        className="text-slate-400"
                      >
                        ? mL ÷ 1 500 = ? mL / img
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </Collapsible>
          </div>

          {isBatchIntro ? (
            /* PHASE 1: Explicit full-width batch overview before extracting 1 unit image */
            <motion.section
              key="level1-batch-intro"
              data-testid="level1-batch-intro"
              aria-labelledby="l1-intro-batch"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
              className="flex flex-col rounded-xl border border-cyan-500/30 bg-[#091420]/95 px-3.5 py-3 sm:px-4 sm:py-3.5 shadow-[inset_0_1px_0_rgba(103,232,249,0.06)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <h3
                  id="l1-intro-batch"
                  className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-slate-300"
                >
                  Lot complet · Charge <TechTerm term="GPU">GPU</TechTerm>
                </h3>
                <span className="font-mono text-[10.5px] text-cyan-300/85">
                  Volume mesuré sur la session
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.22fr)_minmax(0,1fr)] gap-3.5 sm:gap-4 items-center">
                {/* Visual column: full 16:9 mosaic with interactive highlighted astronaut cat tile */}
                <div
                  ref={introMosaicRef}
                  className="relative w-full aspect-video rounded-lg overflow-hidden border border-cyan-400/30 bg-[#050c14] shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
                >
                  <img
                    src={BATCH_GRID_IMG}
                    alt="Mosaïque complète représentant un lot de 1 500 images HD générées par IA, avec une image cible surlignée en cyan"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-[center_36%] select-none"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#050c14]/95 via-[#050c14]/55 to-transparent"
                  />
                  <div className="pointer-events-none absolute left-3 bottom-2 flex items-baseline gap-1.5">
                    <span className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-white tabular-nums leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                      {LEVEL1_SESSION_IMAGES.toLocaleString('fr-FR')}
                    </span>
                    <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-sky-300 whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                      images HD
                    </span>
                  </div>

                  {/* Interactive target tile overlay on the astronaut cat (col 4, row 2) */}
                  <button
                    ref={catTileRef}
                    type="button"
                    onClick={handleStartExtraction}
                    onMouseEnter={() => setIsExtractHovered(true)}
                    onMouseLeave={() => setIsExtractHovered(false)}
                    onFocus={() => setIsExtractHovered(true)}
                    onBlur={() => setIsExtractHovered(false)}
                    data-testid="level1-cat-hotspot"
                    aria-label="Isoler cette image HD du lot de 1 500 images"
                    style={{ left: '59.5%', top: '25.5%', width: '19.9%', height: '24.8%' }}
                    className={`group absolute rounded-[5px] cursor-pointer transition-[background-color,border-color,box-shadow,transform] duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                      isExtractHovered
                        ? 'border border-cyan-200/95 bg-cyan-300/15 shadow-[0_0_24px_rgba(34,211,238,0.65)] scale-[1.03]'
                        : 'border border-cyan-300/45 bg-cyan-400/0 shadow-[0_0_14px_rgba(34,211,238,0.28)]'
                    }`}
                  >
                    <motion.span
                      aria-hidden="true"
                      animate={{ opacity: [0.35, 0.9, 0.35], scale: [1, 1.07, 1] }}
                      transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
                      className="pointer-events-none absolute -inset-1 rounded-[7px] border border-cyan-300/75"
                    />
                    <span className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#061522]/90 border border-cyan-300/65 font-mono text-[8.5px] font-bold uppercase tracking-wider text-cyan-200 whitespace-nowrap shadow-md">
                      1 image
                    </span>
                  </button>
                </div>

                {/* Explanatory column: 18 L total + breakdown + extract CTA */}
                <div className="flex flex-col justify-between gap-3 h-full">
                  <div className="space-y-2.5">
                    <p className="text-xs sm:text-[13px] leading-relaxed text-slate-200">
                      La génération de ce lot de{' '}
                      <strong className="text-white font-semibold">1 500 images HD</strong> a
                      consommé{' '}
                      <strong className="text-cyan-300 font-semibold">
                        18 litres d&apos;eau
                      </strong>{' '}
                      au total :
                    </p>

                    <div className="flex items-center gap-3 rounded-lg border border-white/[0.08] bg-[#06101a]/85 px-2.5 py-2">
                      <div className="relative w-[72px] sm:w-[78px] h-[94px] shrink-0 flex items-center justify-center overflow-visible">
                        <img
                          src={TANK_18L_IMG}
                          alt="Réservoir d'eau de 18 litres consommés pour le lot de 1 500 images"
                          referrerPolicy="no-referrer"
                          className="relative h-[102px] w-[102px] max-w-none object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)] select-none"
                        />
                      </div>
                      {renderWaterBreakdown()}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleStartExtraction}
                    onMouseEnter={() => setIsExtractHovered(true)}
                    onMouseLeave={() => setIsExtractHovered(false)}
                    onFocus={() => setIsExtractHovered(true)}
                    onBlur={() => setIsExtractHovered(false)}
                    data-testid="level1-extract-image-btn"
                    className={`w-full h-10 rounded-lg font-sans text-[13px] font-semibold active:bg-cyan-700 border text-white shadow-[0_6px_20px_rgba(8,145,178,0.32)] transition-all duration-150 inline-flex items-center justify-center gap-2 cursor-pointer ${
                      isExtractHovered
                        ? 'bg-cyan-500 border-cyan-200/70'
                        : 'bg-cyan-600/90 hover:bg-cyan-500 border-cyan-300/50'
                    }`}
                  >
                    <span>Isoler 1 image HD</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </motion.section>
          ) : (
            /* PHASE 2 & FINAL: 2-Block Proportionality Mirror: Full Batch (1 500 images ↔ 18 L) → Single Extracted Image (1 image ↔ ? mL) */
            <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] gap-2 items-stretch">
              {/* LEFT BLOCK: Full Batch (1 500 images HD ↔ 18 L total) */}
              <motion.section
                aria-labelledby="l1-card-batch"
                initial={isExtracting ? { opacity: 0.92 } : false}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.34, ease: EASE_OUT_EXPO }}
                className="flex flex-col rounded-xl border border-white/[0.1] bg-[#091420]/92 px-3 py-2.5 sm:px-3.5 sm:py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
              >
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <h3
                    id="l1-card-batch"
                    className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-slate-300"
                  >
                    Lot complet · Charge <TechTerm term="GPU">GPU</TechTerm>
                  </h3>
                  <span className="font-mono text-[10.5px] text-slate-400">
                    Volume mesuré
                  </span>
                </div>

                {/* Row 1 (Visual): Mosaic of generated images = 1 500 images HD */}
                <div
                  ref={finalMosaicRef}
                  className={`relative h-[124px] sm:h-[136px] rounded-lg overflow-hidden border border-cyan-400/25 bg-[#050c14] ${
                    isExtracting && batchMosaicFlight && !isFlightLanding
                      ? 'opacity-0'
                      : 'opacity-100'
                  }`}
                >
                  <img
                    src={BATCH_GRID_IMG}
                    alt="Mosaïque d'écran représentant un lot de 1 500 images HD générées par IA, avec une vignette surlignée en cyan"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-[center_36%] select-none"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#050c14]/95 via-[#050c14]/60 to-transparent"
                  />
                  <div className="absolute left-2.5 bottom-1.5 flex items-baseline gap-1.5">
                    <span className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-white tabular-nums leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                      {LEVEL1_SESSION_IMAGES.toLocaleString('fr-FR')}
                    </span>
                    <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-sky-300 whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                      images HD
                    </span>
                  </div>
                </div>

                {/* Row 2 (Water Footprint): 18 L Carboy Tank + Exact Breakdown */}
                <motion.div
                  initial={isExtracting ? { opacity: 0, y: 6 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: isExtracting ? 0.16 : 0,
                    duration: 0.34,
                    ease: EASE_OUT_EXPO,
                  }}
                  className="mt-3 flex items-center gap-3 flex-1"
                >
                  <div className="relative w-[86px] sm:w-[92px] h-[110px] shrink-0 flex items-center justify-center overflow-visible">
                    <img
                      src={TANK_18L_IMG}
                      alt="Réservoir d'eau de 18 litres consommés pour le lot de 1 500 images"
                      referrerPolicy="no-referrer"
                      className="relative h-[118px] w-[118px] max-w-none object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)] select-none"
                    />
                  </div>
                  {renderWaterBreakdown()}
                </motion.div>
              </motion.section>

              {/* CENTER VISUAL EXTRACTION CONNECTOR */}
              <motion.div
                aria-hidden="true"
                initial={isExtracting ? { opacity: 0, scale: 0.78, x: -10 } : false}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                transition={{
                  delay: isExtracting ? 0.18 : 0,
                  duration: 0.32,
                  ease: EASE_OUT_EXPO,
                }}
                className="flex md:flex-col items-center justify-center md:justify-start md:pt-[74px] gap-1 px-0.5 select-none"
              >
                <div
                  className={`w-7 h-7 rounded-full border flex items-center justify-center transition-colors duration-200 ${
                    isSuccess
                      ? 'border-emerald-400/60 bg-emerald-950/60 text-emerald-300'
                      : 'border-cyan-400/45 bg-[#091b28] text-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.18)]'
                  }`}
                >
                  <ArrowRight className="hidden md:block w-3.5 h-3.5" />
                  <ArrowDown className="md:hidden w-3.5 h-3.5" />
                </div>
                <span className="font-mono text-[9.5px] leading-tight text-center text-cyan-300/85 tabular-nums whitespace-nowrap">
                  1 sur 1 500
                </span>
              </motion.div>

              {/* RIGHT BLOCK: Single Extracted Image (1 image HD ↔ ? mL / image) */}
              <motion.section
                aria-labelledby="l1-card-answer"
                initial={isExtracting ? { opacity: 0 } : false}
                animate={{ opacity: 1 }}
                transition={{
                  delay: isExtracting ? 0.1 : 0,
                  duration: 0.34,
                  ease: EASE_OUT_EXPO,
                }}
                className={`flex flex-col rounded-xl border px-3 py-2.5 sm:px-3.5 sm:py-3 transition-colors duration-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] ${
                  isSuccess
                    ? 'border-emerald-400/50 bg-emerald-950/25'
                    : isErrorFlash
                    ? lastVerdict === 'under'
                      ? 'border-amber-400/55 bg-amber-950/20'
                      : 'border-rose-400/55 bg-rose-950/20'
                    : 'border-cyan-500/30 bg-[#081622]/92'
                }`}
              >
                {/* Header */}
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <h3
                    id="l1-card-answer"
                    className={`font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] ${
                      isSuccess ? 'text-emerald-300' : 'text-cyan-300'
                    }`}
                  >
                    Image extraite · Unité
                  </h3>
                  {isSuccess ? (
                    <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-semibold text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Validé
                    </span>
                  ) : (
                    <span className="font-mono text-[10.5px] text-slate-400">
                      Coût en eau
                    </span>
                  )}
                </div>

                {/* Row 1 (Visual): Extracted Single Hero Image = 1 image HD */}
                <div
                  ref={extractedHeroRef}
                  className={`relative h-[124px] sm:h-[136px] rounded-lg overflow-hidden border bg-[#050c14] transition-colors duration-200 ${
                    isExtracting && !isFlightLanding ? 'opacity-0' : 'opacity-100'
                  } ${
                    isSuccess
                      ? 'border-emerald-400/65 shadow-[0_0_18px_rgba(52,211,153,0.16)]'
                      : 'border-cyan-300/55 shadow-[0_0_18px_rgba(34,211,238,0.14)]'
                  }`}
                >
                  <img
                    src={SINGLE_IMAGE_IMG}
                    alt="Image HD unique extraite du lot : un chat astronaute flottant devant une planète turquoise"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-[center_32%] select-none"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#050c14]/95 via-[#050c14]/50 to-transparent"
                  />
                  <div className="absolute left-2.5 bottom-1.5 flex items-baseline gap-1.5">
                    <span className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-white tabular-nums leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                      1
                    </span>
                    <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-cyan-300 whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                      image HD
                    </span>
                  </div>
                </div>

                {/* Row 2 (Water Footprint Input): Small Graduated Vial + Controls */}
                <motion.div
                  initial={isExtracting ? { opacity: 0, y: 8 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: isExtracting ? 0.28 : 0,
                    duration: 0.34,
                    ease: EASE_OUT_EXPO,
                  }}
                  className="mt-3 flex items-center gap-2.5 flex-1"
                >
                <div className="relative w-[58px] sm:w-[64px] h-[110px] shrink-0 flex items-center justify-center overflow-visible">
                  <div className="relative isolate h-[126px] w-[126px] shrink-0 select-none">
                    {/* Empty graduated laboratory cylinder */}
                    <img
                      src={VIAL_ML_IMG}
                      alt="Éprouvette graduée de laboratoire dont le niveau d'eau suit votre réglage en millilitres"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain drop-shadow-[0_5px_10px_rgba(0,0,0,0.45)]"
                    />

                    {/* Dynamic liquid column (multiply keeps the dark graduation ticks crisp on top) */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute left-[42.8%] right-[42.8%] top-[26.5%] bottom-[19.2%] overflow-hidden rounded-b-[8px] mix-blend-multiply"
                    >
                      <div
                        style={{ height: `${cylinderFillPct}%` }}
                        className={`absolute inset-x-0 bottom-0 transition-[height,background-color] duration-200 ease-out ${
                          isSuccess
                            ? 'bg-gradient-to-t from-emerald-500 via-teal-400 to-cyan-300'
                            : isErrorFlash
                            ? lastVerdict === 'under'
                              ? 'bg-gradient-to-t from-amber-500 via-amber-400 to-amber-300'
                              : 'bg-gradient-to-t from-rose-500 via-rose-400 to-rose-300'
                            : 'bg-gradient-to-t from-cyan-500 via-cyan-300 to-sky-200'
                        }`}
                      />
                    </div>

                    {/* Luminous translucent water sheen + 3D elliptical meniscus surface */}
                    {cylinderFillPct > 0 && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute left-[42.8%] right-[42.8%] top-[26.5%] bottom-[19.2%]"
                      >
                        <div
                          style={{ height: `${cylinderFillPct}%` }}
                          className="absolute inset-x-0 bottom-0 overflow-hidden rounded-b-[8px] transition-[height] duration-200 ease-out"
                        >
                          <div
                            className={`absolute inset-0 ${
                              isSuccess
                                ? 'bg-emerald-300/20'
                                : isErrorFlash
                                ? lastVerdict === 'under'
                                  ? 'bg-amber-300/20'
                                  : 'bg-rose-300/20'
                                : 'bg-cyan-300/20'
                            }`}
                          />
                          <div className="absolute inset-y-0 left-[14%] w-[18%] bg-gradient-to-r from-white/45 to-transparent" />
                        </div>
                        <div
                          style={{ bottom: `calc(${cylinderFillPct}% - 2.5px)` }}
                          className={`absolute inset-x-[1px] h-[5px] rounded-full border transition-[bottom,background-color,border-color] duration-200 ease-out ${
                            isSuccess
                              ? 'bg-emerald-200/85 border-emerald-300'
                              : isErrorFlash
                              ? lastVerdict === 'under'
                                ? 'bg-amber-200/85 border-amber-300'
                                : 'bg-rose-200/85 border-rose-300'
                              : 'bg-cyan-100/85 border-cyan-300'
                          }`}
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex-1 min-w-0 flex flex-col justify-center gap-2.5">
                  {/* Single Stepper + Direct Keyboard Input */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleStep(-1)}
                      disabled={isSuccess || waterAmount <= 0}
                      aria-label="Diminuer de 1 millilitre par image"
                      data-testid="level1-decrement-btn"
                      className="w-10 h-11 rounded-lg bg-[#0d1824] hover:bg-[#152638] disabled:opacity-45 border border-white/[0.12] hover:border-cyan-400/40 text-slate-100 flex items-center justify-center transition-colors shrink-0"
                    >
                      <Minus className="w-4 h-4" />
                    </button>

                    <label
                      className={`flex-1 min-w-0 h-11 rounded-lg bg-[#060f18] border px-2.5 flex items-center justify-center gap-2 cursor-text transition-colors ${
                        isSuccess
                          ? 'border-emerald-400/60'
                          : isErrorFlash
                          ? lastVerdict === 'under'
                            ? 'border-amber-400/70 animate-shake'
                            : 'border-rose-400/70 animate-shake'
                          : 'border-cyan-400/35 focus-within:border-cyan-300 focus-within:ring-2 focus-within:ring-cyan-400/25'
                      }`}
                    >
                      <input
                        type="text"
                        inputMode="numeric"
                        value={inputDraft}
                        disabled={isSuccess}
                        onChange={(e) => handleInputChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleValidate();
                          } else if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            handleStep(1);
                          } else if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            handleStep(-1);
                          }
                        }}
                        placeholder="?"
                        aria-label="Coût en eau d'une image HD en millilitres par image"
                        data-testid="level1-ml-input"
                        className={`w-[3.2ch] min-w-0 bg-transparent text-right font-mono text-2xl font-bold tabular-nums focus:outline-none placeholder:text-slate-500 ${
                          isSuccess
                            ? 'text-emerald-300'
                            : isErrorFlash
                            ? lastVerdict === 'under'
                              ? 'text-amber-300'
                              : 'text-rose-300'
                            : 'text-white'
                        }`}
                      />
                      <span className="font-mono text-xs font-semibold text-slate-400 shrink-0 select-none whitespace-nowrap">
                        mL / img
                      </span>
                    </label>

                    <button
                      type="button"
                      onClick={() => handleStep(1)}
                      disabled={isSuccess || waterAmount >= LEVEL1_MAX_INPUT_ML}
                      aria-label="Augmenter de 1 millilitre par image"
                      data-testid="level1-increment-btn"
                      className="w-10 h-11 rounded-lg bg-[#0d1824] hover:bg-[#152638] disabled:opacity-45 border border-white/[0.12] hover:border-cyan-400/40 text-slate-100 flex items-center justify-center transition-colors shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Concise Primary Validation Button (no repeated value/unit) */}
                  <button
                    type="button"
                    onClick={handleValidate}
                    disabled={isSuccess || waterAmount <= 0}
                    data-testid="level1-submit-btn"
                    className={`w-full h-10 rounded-lg font-sans text-[13px] font-semibold border transition-all duration-150 inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      isSuccess
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 cursor-default'
                        : waterAmount <= 0
                        ? 'bg-white/[0.04] border-white/[0.08] text-slate-400 cursor-not-allowed'
                        : isErrorFlash
                        ? lastVerdict === 'under'
                          ? 'bg-amber-600/80 border-amber-400/60 text-white animate-shake'
                          : 'bg-rose-600/80 border-rose-400/60 text-white animate-shake'
                        : 'bg-cyan-600/85 hover:bg-cyan-500/90 active:bg-cyan-700 border-cyan-400/40 text-white shadow-[0_6px_18px_rgba(8,145,178,0.28)]'
                    }`}
                  >
                    {isSuccess ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>Relevé validé</span>
                      </>
                    ) : waterAmount <= 0 ? (
                      <span>Saisissez votre résultat</span>
                    ) : isErrorFlash ? (
                      <span>
                        {lastVerdict === 'over'
                          ? 'Trop élevé · Réessayer'
                          : 'Trop faible · Réessayer'}
                      </span>
                    ) : (
                      <span>Valider</span>
                    )}
                  </button>
                  {/* Dynamic Concrete Everyday Volume Benchmark tied directly to the graduated vial */}
                  <div
                    data-testid="level1-volume-benchmark"
                    className="min-h-[17px] text-center font-mono text-[11.5px] tabular-nums leading-tight"
                  >
                    {volumeEquivalent ? (
                      <span
                        className={
                          isSuccess ? 'text-emerald-300 font-semibold' : 'text-slate-300'
                        }
                      >
                        Repère : {volumeEquivalent.label}
                        {volumeEquivalent.referenceMl ? (
                          <span
                            className={
                              isSuccess ? 'text-emerald-300/80' : 'text-slate-400'
                            }
                          >
                            {' '}
                            ({volumeEquivalent.referenceMl} mL)
                          </span>
                        ) : null}
                      </span>
                    ) : (
                      <span className="text-slate-500">
                        Saisissez un volume en mL pour doser l&apos;éprouvette
                      </span>
                    )}
                  </div>
                </div>
              </motion.div>
            </motion.section>
          </div>
          )}

          {/* Portaled FLIP overlay for the folding left mosaic (underneath the flying cat) */}
          {isExtracting &&
            batchMosaicFlight &&
            typeof document !== 'undefined' &&
            createPortal(
              <motion.div
                aria-hidden="true"
                className="fixed z-[110] pointer-events-none overflow-hidden box-border border bg-[#050c14]"
                initial={{
                  left: batchMosaicFlight.from.left,
                  top: batchMosaicFlight.from.top,
                  width: batchMosaicFlight.from.width,
                  height: batchMosaicFlight.from.height,
                  borderRadius: 8,
                  borderColor: 'rgba(34, 211, 238, 0.3)',
                  opacity: 1,
                }}
                animate={{
                  left: batchMosaicFlight.to.left,
                  top: batchMosaicFlight.to.top,
                  width: batchMosaicFlight.to.width,
                  height: batchMosaicFlight.to.height,
                  borderRadius: 8,
                  borderColor: 'rgba(34, 211, 238, 0.25)',
                  opacity: isFlightLanding ? 0 : 1,
                }}
                transition={{
                  duration: 0.56,
                  ease: EASE_OUT_EXPO,
                  opacity: { duration: 0.11, ease: 'easeOut' },
                }}
              >
                <img
                  src={BATCH_GRID_IMG}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[center_36%] select-none"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#050c14]/95 via-[#050c14]/60 to-transparent" />
                <div className="absolute left-2.5 bottom-1.5 flex items-baseline gap-1.5">
                  <span className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-white tabular-nums leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                    {LEVEL1_SESSION_IMAGES.toLocaleString('fr-FR')}
                  </span>
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-sky-300 whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                    images HD
                  </span>
                </div>
              </motion.div>,
              document.body
            )}

          {/* Portaled FLIP overlay for the extracted astronaut cat tile */}
          {isExtracting &&
            catFlight &&
            typeof document !== 'undefined' &&
            createPortal(
              <motion.div
                aria-hidden="true"
                className="fixed z-[120] pointer-events-none overflow-hidden box-border border bg-[#050c14]"
                initial={{
                  left: catFlight.from.left,
                  top: catFlight.from.top,
                  width: catFlight.from.width,
                  height: catFlight.from.height,
                  borderRadius: 6,
                  borderColor: 'rgba(103, 232, 249, 0.95)',
                  boxShadow: '0 0 26px rgba(34,211,238,0.75)',
                  opacity: 1,
                }}
                animate={{
                  left: catFlight.to.left,
                  top: catFlight.to.top,
                  width: catFlight.to.width,
                  height: catFlight.to.height,
                  borderRadius: 8,
                  borderColor: 'rgba(103, 232, 249, 0.55)',
                  boxShadow: '0 0 18px rgba(34,211,238,0.14)',
                  opacity: isFlightLanding ? 0 : 1,
                }}
                transition={{
                  duration: 0.72,
                  ease: EASE_OUT_EXPO,
                  opacity: { duration: 0.11, ease: 'easeOut' },
                }}
                onAnimationComplete={handleFlightArrived}
              >
                <img
                  src={SINGLE_IMAGE_IMG}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[center_32%] select-none"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#050c14]/95 via-[#050c14]/50 to-transparent" />
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.36, duration: 0.24 }}
                  className="absolute left-2.5 bottom-1.5 flex items-baseline gap-1.5"
                >
                  <span className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-white tabular-nums leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                    1
                  </span>
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-cyan-300 whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                    image HD
                  </span>
                </motion.div>
              </motion.div>,
              document.body
            )}

          <AnimatePresence>
            {!diegeticMode && isSuccess && (
              <LevelSuccessCard
                title="RELEVÉ VALIDÉ · 12 mL / IMAGE"
                description={
                  <>
                    Exactement : 18 000 mL ÷ 1 500 = 12 mL par image HD (eau directe de{' '}
                    <TechTerm term="Refroidissement">refroidissement</TechTerm> et{' '}
                    <TechTerm term="Eau indirecte">eau indirecte</TechTerm> des centrales
                    électriques). Multiplié par des milliards de{' '}
                    <TechTerm term="Requête">requêtes</TechTerm>, l&apos;impact devient colossal !
                    Passons maintenant à l&apos;action sur le circuit d&apos;HYDRA.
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
    <div className="flex-1 flex flex-col">{content}</div>
  ) : (
    <LevelShell wide>{content}</LevelShell>
  );
}
