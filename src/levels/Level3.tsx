import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Droplets,
  Gauge,
  Radar,
  Search,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import NaiaDialogue from '../components/NaiaDialogue';
import { useStationNaiaDock } from '../components/NaiaContext';
import TechTerm from '../components/TechTerm';
import LevelHeader from '../components/LevelHeader';
import LevelShell from '../components/LevelShell';
import MissionWorkspace from '../components/MissionWorkspace';
import ActionButton from '../components/ActionButton';
import LevelSuccessCard from '../components/LevelSuccessCard';
import HoloCityLeakMap from '../components/instruments/HoloCityLeakMap';
import StationCommandButton from '../v2/components/StationCommandButton';
import { EASE_OUT_EXPO } from '../utils/motion';
import { soundManager } from '../utils/soundManager';
import { useErrorFeedback } from '../utils/useErrorFeedback';
import {
  LEVEL3_LEAK_SENSOR_ID,
  LEVEL3_NOMINAL_PRESSURE_BAR,
  LEVEL3_PRESSURE_MAX_BAR,
  type LeakRepairPhase,
  type LeakSensorId,
  type LeakTimeMode,
  computeNightFlowFillPct,
  computePressureFillPct,
  evaluateLeakIsolation,
  formatNightFlowLpm,
  formatPressureBar,
  getSensorById,
  getSensorReading,
} from '../utils/leakDetectionRules';

export default function Level3({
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
  const [timeMode, setTimeMode] = useState<LeakTimeMode>('day');
  const [nudgeNightMode, setNudgeNightMode] = useState(false);
  const [selectedSensor, setSelectedSensor] = useState<LeakSensorId | null>(null);
  const [failedSensors, setFailedSensors] = useState<LeakSensorId[]>([]);
  const [lastFailedSensor, setLastFailedSensor] = useState<LeakSensorId | null>(null);
  const { errorMsg, isErrorFlash, triggerError, clearError } = useErrorFeedback();

  const [repairPhase, setRepairPhase] = useState<LeakRepairPhase>('idle');
  const [repairSubStage, setRepairSubStage] = useState<'isolating' | 'closing'>('isolating');
  const [hasScored, setHasScored] = useState(false);

  const stationDock = useStationNaiaDock();
  const onScoreUpdateRef = useRef(onScoreUpdate);
  onScoreUpdateRef.current = onScoreUpdate;
  const hasScoredRef = useRef(hasScored);
  hasScoredRef.current = hasScored;
  const onSolvedStateChangeRef = useRef(onSolvedStateChange);
  onSolvedStateChangeRef.current = onSolvedStateChange;
  const detectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nudgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (detectTimerRef.current) clearTimeout(detectTimerRef.current);
      if (nudgeTimerRef.current) clearTimeout(nudgeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (repairPhase !== 'repairing') return;
    setRepairSubStage('isolating');
    const midTimer = setTimeout(() => {
      setRepairSubStage('closing');
    }, 750);
    const doneTimer = setTimeout(() => {
      setRepairPhase('done');
      soundManager.playSuccess();
      if (!hasScoredRef.current) {
        setHasScored(true);
        onScoreUpdateRef.current(150, 35);
      }
    }, 1450);
    return () => {
      clearTimeout(midTimer);
      clearTimeout(doneTimer);
    };
  }, [repairPhase]);

  const isSuccess = repairPhase === 'done';
  const isActive = repairPhase === 'detecting' || repairPhase === 'repairing';
  const isNight = timeMode === 'night' || isActive || isSuccess;

  useEffect(() => {
    onSolvedStateChangeRef.current?.(isSuccess);
  }, [isSuccess]);

  const handleChangeTimeMode = (mode: LeakTimeMode) => {
    if (repairPhase !== 'idle' || mode === timeMode) return;
    soundManager.playClick();
    setTimeMode(mode);
    if (mode === 'night') {
      setNudgeNightMode(false);
      if (nudgeTimerRef.current) clearTimeout(nudgeTimerRef.current);
    }
    clearError();
  };

  const handleSelect = (id: LeakSensorId) => {
    if (repairPhase !== 'idle') return;
    if (failedSensors.includes(id)) return;
    soundManager.playClick();
    setSelectedSensor(id);
    setLastFailedSensor(null);
    clearError();
  };

  const handleConfirm = () => {
    if (repairPhase !== 'idle' || !selectedSensor) return;
    if (failedSensors.includes(selectedSensor)) return;

    if (!isNight) {
      setNudgeNightMode(true);
      if (nudgeTimerRef.current) clearTimeout(nudgeTimerRef.current);
      nudgeTimerRef.current = setTimeout(() => setNudgeNightMode(false), 2600);
      triggerError(
        "À 14h00, l'activité normale rend la fuite indiscernable des consommations habituelles. Analysez le réseau à un créneau plus calme."
      );
      return;
    }

    const verdict = evaluateLeakIsolation(selectedSensor);
    if (verdict.isCorrect) {
      setLastFailedSensor(null);
      clearError();
      setRepairPhase('detecting');
      detectTimerRef.current = setTimeout(() => {
        setRepairPhase('repairing');
      }, 750);
    } else {
      const wrongId = selectedSensor;
      setFailedSensors((prev) => (prev.includes(wrongId) ? prev : [...prev, wrongId]));
      setLastFailedSensor(wrongId);
      setSelectedSensor(null);
      triggerError(
        verdict.errorMessage ??
          "Erreur d'analyse. Ce secteur présente une pression et un débit nocturne normaux."
      );
      onMistake?.();
    }
  };

  const inspectedSensor = getSensorById(
    isSuccess || isActive ? LEVEL3_LEAK_SENSOR_ID : selectedSensor
  );
  const inspectedReading = inspectedSensor
    ? getSensorReading(inspectedSensor, isNight ? 'night' : 'day')
    : null;
  const nominalRefPct = computePressureFillPct(
    LEVEL3_NOMINAL_PRESSURE_BAR,
    LEVEL3_PRESSURE_MAX_BAR
  );

  const repairHeadline =
    repairPhase === 'detecting'
      ? 'Localisation de la brèche…'
      : repairPhase === 'repairing'
      ? repairSubStage === 'isolating'
        ? 'Isolation · Zone Industrielle…'
        : 'Fermeture des vannes…'
      : 'Secteur C isolé · +35 % réserves';

  const content = (
    <>
      {!diegeticMode && <LevelHeader level={3} icon={Radar} />}

      <div className={diegeticMode ? '' : 'mb-3.5 sm:mb-4'}>
        <NaiaDialogue
          variant={diegeticMode ? 'minimal' : 'default'}
          message={
            <>
              Le refroidissement d&apos;HYDRA est stabilisé, mais les réserves continuent de
              baisser : une fuite souterraine aggrave la pénurie ! Comme le ferait une{' '}
              <TechTerm term="IA" /> de détection, à toi de croiser la pression et le débit la
              nuit, quand la ville dort, pour éviter les faux positifs.
            </>
          }
          reaction={errorMsg ? { message: errorMsg, emotion: 'alert' } : null}
          successFeedback={
            diegeticMode && isSuccess
              ? {
                  title: 'FUITE ISOLÉE AVEC SUCCÈS',
                  message: (
                    <>
                      Bien joué ! En croisant la chute de pression (3,7 bar) avec le débit nocturne
                      anormal (46 L/min alors que les usines sont fermées), tu as reproduit la
                      logique d&apos;une <TechTerm term="IA" /> de détection de fuites. Les équipes
                      d&apos;intervention sont en route !
                    </>
                  ),
                }
              : null
          }
          onDismissReaction={clearError}
          emotion={isSuccess ? 'happy' : 'neutral'}
        />
      </div>

      <MissionWorkspace
        compact={diegeticMode}
        minimal={diegeticMode}
        solved={diegeticMode && isSuccess}
        className={diegeticMode ? 'lg:flex-1 lg:flex lg:flex-col' : ''}
        bodyClassName={diegeticMode ? 'lg:flex-1 lg:flex lg:flex-col' : ''}
        hydra={
          diegeticMode
            ? null
            : {
                status: 'hostile',
                message:
                  'Chute de pression détectée sur le réseau municipal. Pompage compensatoire maintenu pour sécuriser les serveurs.',
              }
        }
        objective="Analysez les relevés du réseau et isolez le secteur présentant une fuite (chute de pression ET débit anormal)."
      >
        <div
          data-testid="level3-holotable-workspace"
          className={
            diegeticMode
              ? 'flex flex-col lg:flex-1 min-h-0 text-slate-200'
              : 'space-y-3 text-slate-200'
          }
        >
          {/* Full-Width Map in the Widest Center Band + Chamfer-Aligned Borderless Bottom Console Strip */}
          <div
            className={
              diegeticMode
                ? 'flex flex-col flex-1 min-h-0'
                : 'flex flex-col flex-1 min-h-0 rounded-xl border border-cyan-400/25 bg-[#050f19] overflow-hidden shadow-[inset_0_0_36px_rgba(6,182,212,0.09)]'
            }
          >
            <div
              className={
                diegeticMode
                  ? 'flex flex-col flex-1 min-h-0 rounded-lg border border-cyan-400/22 bg-[#050f19] overflow-hidden shadow-[inset_0_0_36px_rgba(6,182,212,0.09)]'
                  : 'flex flex-col flex-1 min-h-0'
              }
            >
              <HoloCityLeakMap
                timeMode={timeMode}
                onChangeTimeMode={handleChangeTimeMode}
                nudgeNightMode={nudgeNightMode}
                selectedSensor={selectedSensor}
                failedSensors={failedSensors}
                lastFailedSensor={lastFailedSensor}
                isErrorFlash={isErrorFlash}
                repairPhase={repairPhase}
                repairSubStage={repairSubStage}
                onSelectSensor={handleSelect}
                compact={diegeticMode}
              />
            </div>

            {/* Spacious 2-Row Bottom Console Strip (aligned inboard of the octagonal bevels, zero corner clipping) */}
            <div
              className={
                diegeticMode
                  ? 'shrink-0 pt-2.5 pb-0.5 px-1 sm:px-2 lg:px-6'
                  : 'shrink-0 border-t border-cyan-500/20 bg-[#06121e]/96 px-4 lg:px-5 py-2.5'
              }
            >
              <AnimatePresence mode="wait" initial={false}>
                {isActive || isSuccess ? (
                  <motion.div
                    key="console-repair-strip"
                    data-testid="level3-repair-progress"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{
                      opacity: 1,
                      y: 0,
                      transition: { duration: 0.18, ease: EASE_OUT_EXPO },
                    }}
                    exit={{ opacity: 0 }}
                    className="space-y-1.5 py-0.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        {isSuccess ? (
                          <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                        ) : repairPhase === 'detecting' ? (
                          <Search className="w-4 h-4 text-amber-300 shrink-0" />
                        ) : (
                          <Wrench className="w-4 h-4 text-amber-300 shrink-0" />
                        )}
                        <span
                          className={`font-mono text-xs font-bold truncate ${
                            isSuccess ? 'text-emerald-200' : 'text-amber-200'
                          }`}
                        >
                          {repairHeadline}
                        </span>
                      </div>

                      <div className="hidden sm:flex items-center gap-3 font-mono text-[11px] shrink-0">
                        {[
                          {
                            label: 'Détection',
                            done: repairPhase === 'repairing' || isSuccess,
                            active: repairPhase === 'detecting',
                          },
                          {
                            label: 'Isolation',
                            done:
                              (repairPhase === 'repairing' && repairSubStage === 'closing') ||
                              isSuccess,
                            active: repairPhase === 'repairing' && repairSubStage === 'isolating',
                          },
                          {
                            label: 'Fermeture',
                            done: isSuccess,
                            active: repairPhase === 'repairing' && repairSubStage === 'closing',
                          },
                        ].map((step) => (
                          <span
                            key={step.label}
                            className={`whitespace-nowrap ${
                              step.done
                                ? 'text-emerald-300 font-semibold'
                                : step.active
                                ? 'text-amber-300 font-semibold'
                                : 'text-slate-500'
                            }`}
                          >
                            {step.done ? '✓ ' : ''}
                            {step.label}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
                      <motion.div
                        className={`h-full rounded-full ${
                          isSuccess ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                        initial={{ width: '0%' }}
                        animate={{
                          width: repairPhase === 'detecting' ? '34%' : '100%',
                        }}
                        transition={{
                          duration:
                            repairPhase === 'detecting'
                              ? 0.72
                              : repairPhase === 'repairing'
                              ? 1.4
                              : 0.22,
                          ease: EASE_OUT_EXPO,
                        }}
                      />
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key={`${timeMode}-${inspectedSensor?.id ?? 'empty'}`}
                    data-testid="level3-sensor-diagnostic"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1, transition: { duration: 0.16 } }}
                    exit={{ opacity: 0, transition: { duration: 0.1 } }}
                    className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4"
                  >
                    {/* Left Spacious Inspection Area (Identity + Context on row 1, Dual Gauges on row 2) */}
                    {inspectedSensor && inspectedReading ? (
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-cyan-300 text-slate-950 font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                            {inspectedSensor.id}
                          </span>
                          <span className="text-[13px] font-semibold text-white whitespace-nowrap shrink-0">
                            {inspectedSensor.location}
                          </span>
                          <span aria-hidden="true" className="text-slate-500 shrink-0">
                            ·
                          </span>
                          <span className="text-xs text-slate-300 truncate">
                            {inspectedReading.note}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="min-w-0">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-mono mb-1">
                              <span className="inline-flex items-center gap-1 text-slate-300 whitespace-nowrap">
                                <Gauge
                                  className="w-3 h-3 text-sky-400 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Pression</span>
                                <span className="hidden sm:inline text-[10px] text-slate-400 tabular-nums">
                                  (réf. 4,0)
                                </span>
                              </span>
                              <span className="font-bold text-white tabular-nums whitespace-nowrap shrink-0">
                                {formatPressureBar(inspectedReading.pressureBar)}
                              </span>
                            </div>
                            <div className="relative h-1.5 rounded-full bg-slate-900 border border-white/[0.06] overflow-visible">
                              <div
                                className="h-full rounded-full bg-sky-400 transition-[width] duration-200"
                                style={{
                                  width: `${computePressureFillPct(inspectedReading.pressureBar)}%`,
                                }}
                              />
                              <span
                                aria-hidden="true"
                                title="Seuil nominal 4,0 bar"
                                className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-amber-300/90 rounded-full"
                                style={{ left: `${nominalRefPct}%` }}
                              />
                            </div>
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-mono mb-1">
                              <span className="inline-flex items-center gap-1 text-slate-300 whitespace-nowrap">
                                <Droplets
                                  className="w-3 h-3 text-cyan-400 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{isNight ? 'Débit 03h' : 'Débit 14h'}</span>
                              </span>
                              <span className="font-bold text-cyan-200 tabular-nums whitespace-nowrap shrink-0">
                                {formatNightFlowLpm(inspectedReading.flowLpm)}
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-900 border border-white/[0.06] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-cyan-400 transition-[width] duration-200"
                                style={{
                                  width: `${computeNightFlowFillPct(inspectedReading.flowLpm)}%`,
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5 flex-1 min-w-0 text-xs text-slate-300 py-1">
                        <Radar className="w-4 h-4 text-cyan-400/85 shrink-0" aria-hidden="true" />
                        <p className="leading-snug">
                          Sélectionnez un secteur sur la carte pour inspecter son contexte, sa
                          pression (réf. 4,0 bar) et son débit.
                        </p>
                      </div>
                    )}

                    {/* Right Primary Action CTA (diegetic mode) */}
                    {diegeticMode && (
                      <div className="w-full md:w-[224px] shrink-0">
                        <StationCommandButton
                          onClick={handleConfirm}
                          tone="sky"
                          disabled={!selectedSensor}
                          isError={isErrorFlash}
                          icon={<Wrench className="w-4 h-4 shrink-0" />}
                          label={
                            isErrorFlash
                              ? !isNight
                                ? 'Relevé diurne · Réanalysez'
                                : 'Fausse piste · Réanalysez'
                              : inspectedSensor
                              ? `Isoler · ${inspectedSensor.location}`
                              : 'Choisir un secteur'
                          }
                          hotkeyEnter
                        />
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Dynamic Return-to-Room / Airlock CTA portaled into the modal header */}
          {diegeticMode &&
            isSuccess &&
            (() => {
              const headerBtn = (
                <div key="exit-room-cta-l3" data-testid="level3-return-room-cta">
                  <StationCommandButton
                    onClick={onComplete}
                    tone="emerald"
                    label="Voir le sas déverrouillé"
                    icon={<ArrowRight className="w-3.5 h-3.5" />}
                    iconPosition="right"
                    className="!w-auto !h-7 sm:!h-7.5 !px-3 !text-xs !rounded-xl"
                    hotkeyEnter
                  />
                </div>
              );
              return stationDock?.headerActionContainer ? (
                createPortal(headerBtn, stationDock.headerActionContainer)
              ) : (
                <div className="mt-3 flex justify-end">{headerBtn}</div>
              );
            })()}

          {/* Confirm selected sensor button (non-diegetic standalone fallback) */}
          {!diegeticMode && repairPhase === 'idle' && (
            <div className="flex justify-center pt-1">
              <ActionButton
                onClick={handleConfirm}
                disabled={!selectedSensor}
                isError={isErrorFlash}
              >
                <Wrench className="w-5 h-5" />
                {isErrorFlash
                  ? !isNight
                    ? 'RELEVÉ DIURNE : RÉANALYSEZ'
                    : 'FAUSSE PISTE : RÉANALYSEZ'
                  : selectedSensor
                  ? `ISOLER LA FUITE (CAPTEUR ${selectedSensor})`
                  : 'SÉLECTIONNEZ UN SECTEUR'}
              </ActionButton>
            </div>
          )}

          {/* Success panel (non-diegetic standalone fallback) */}
          <AnimatePresence>
            {!diegeticMode && isSuccess && (
              <LevelSuccessCard
                title="FUITE ISOLÉE AVEC SUCCÈS"
                description={
                  <>
                    Bien joué ! En croisant la chute de pression (3,7 bar) avec le débit nocturne
                    anormal (46 L/min alors que les usines sont fermées), tu as reproduit la
                    logique d&apos;une <TechTerm term="IA" /> de détection de fuites. Les équipes
                    d&apos;intervention sont en route !
                  </>
                }
                buttonLabel="PASSER À L'ÉTAPE SUIVANTE"
                onContinue={onComplete}
              />
            )}
          </AnimatePresence>
        </div>
      </MissionWorkspace>
    </>
  );

  return diegeticMode ? (
    <div className="lg:flex-1 lg:flex lg:flex-col">{content}</div>
  ) : (
    <LevelShell wide>{content}</LevelShell>
  );
}
