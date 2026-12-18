import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  List,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  Wrench,
  X,
} from 'lucide-react';
import { EASE_OUT_EXPO } from '../../utils/motion';
import { soundManager } from '../../utils/soundManager';
import { BACK_PRIORITY } from '../../utils/keyboardShortcuts';
import { useBackShortcut } from '../../utils/useBackShortcut';
import {
  LEVEL3_HOLO_MAP_SRC,
  LEVEL3_LEAK_SENSOR_ID,
  LEVEL3_NETWORK_CONDUITS,
  LEVEL3_NOMINAL_PRESSURE_BAR,
  LEVEL3_SENSORS,
  type LeakRepairPhase,
  type LeakSensorId,
  type LeakTimeMode,
  formatNightFlowLpm,
  formatPressureBar,
  getSensorById,
  getSensorReading,
} from '../../utils/leakDetectionRules';

interface HoloCityLeakMapProps {
  timeMode: LeakTimeMode;
  onChangeTimeMode: (mode: LeakTimeMode) => void;
  nudgeNightMode?: boolean;
  selectedSensor: LeakSensorId | null;
  failedSensors: LeakSensorId[];
  lastFailedSensor: LeakSensorId | null;
  isErrorFlash: boolean;
  repairPhase: LeakRepairPhase;
  repairSubStage: 'isolating' | 'closing';
  onSelectSensor: (id: LeakSensorId) => void;
  compact?: boolean;
}

export default function HoloCityLeakMap({
  timeMode,
  onChangeTimeMode,
  nudgeNightMode = false,
  selectedSensor,
  failedSensors,
  lastFailedSensor,
  isErrorFlash,
  repairPhase,
  repairSubStage,
  onSelectSensor,
  compact = false,
}: HoloCityLeakMapProps) {
  const [mapLoadError, setMapLoadError] = useState(false);
  const [isLedgerOpen, setIsLedgerOpen] = useState(false);

  const isSuccess = repairPhase === 'done';
  const isActive = repairPhase === 'detecting' || repairPhase === 'repairing';
  const isNight = timeMode === 'night' || isActive || isSuccess;
  const valvesClosed =
    isSuccess || (repairPhase === 'repairing' && repairSubStage === 'closing');

  const leakSensor = getSensorById(LEVEL3_LEAK_SENSOR_ID)!;
  const leakTrunk = LEVEL3_NETWORK_CONDUITS.find((c) => c.isLeakTrunk)!;
  const leakFrom = getSensorById(leakTrunk.from)!;
  const leakTo = getSensorById(leakTrunk.to)!;
  const leakPathD = `M ${leakFrom.xPct} ${leakFrom.yPct} Q ${leakTrunk.cx} ${leakTrunk.cy} ${leakTo.xPct} ${leakTo.yPct}`;
  const valveMidXPct = 0.25 * leakFrom.xPct + 0.5 * leakTrunk.cx + 0.25 * leakTo.xPct;
  const valveMidYPct = 0.25 * leakFrom.yPct + 0.5 * leakTrunk.cy + 0.25 * leakTo.yPct;

  // Close the slide-over ledger automatically when isolation begins
  useEffect(() => {
    if (isActive || isSuccess) {
      setIsLedgerOpen(false);
    }
  }, [isActive, isSuccess]);

  // Allow Escape to close the slide-over drawer without closing the parent room modal
  useEffect(() => {
    if (!isLedgerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setIsLedgerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isLedgerOpen]);

  useBackShortcut(
    () => setIsLedgerOpen(false),
    isLedgerOpen,
    BACK_PRIORITY.STATION_POPOVER
  );

  const toggleLedger = () => {
    soundManager.playClick();
    setIsLedgerOpen((prev) => !prev);
  };

  return (
    <div
      data-testid="level3-holo-map"
      className={`relative w-full ${
        compact ? 'min-h-[290px] sm:min-h-[340px] lg:min-h-0' : 'min-h-[360px] sm:min-h-[430px]'
      } flex-1 bg-[#050f19] ${compact ? 'rounded-lg lg:rounded-none' : 'rounded-lg'} isolate overflow-hidden select-none`}
    >
      {/* Holographic City Blueprint Layer */}
      {!mapLoadError && (
        <img
          src={LEVEL3_HOLO_MAP_SRC}
          alt="Carte holographique du réseau d'eau municipal"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setMapLoadError(true)}
          className={`absolute inset-0 w-full h-full object-cover object-center transition-[filter,opacity] duration-500 ${
            isSuccess
              ? 'opacity-92 brightness-[0.95] saturate-[1.08]'
              : isNight
              ? 'opacity-92 brightness-[0.90] contrast-[1.09] saturate-[1.08]'
              : 'opacity-95 brightness-[1.07] contrast-[1.02] saturate-[0.88]'
          }`}
        />
      )}

      {/* Fallback technical grid if image unavailable */}
      {mapLoadError && (
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(34,211,238,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(34,211,238,0.22) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />
      )}

      {/* Subtle day/night atmospheric tint + vignette */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
          isNight ? 'opacity-100' : 'opacity-0'
        } bg-[radial-gradient(ellipse_at_center,rgba(6,182,212,0.04)_38%,rgba(3,9,16,0.74)_100%)]`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
          isNight ? 'opacity-0' : 'opacity-100'
        } bg-[radial-gradient(ellipse_at_center,rgba(186,230,253,0.06)_40%,rgba(8,18,30,0.62)_100%)]`}
      />

      {/* Sweeping Holographic Radar Beam in Night Analysis Mode */}
      {isNight && !isSuccess && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 will-change-transform"
          initial={{ y: '-18%' }}
          animate={{ y: '104%' }}
          transition={{ duration: 5.2, repeat: Infinity, ease: 'linear' }}
        >
          <div
            className="w-full h-14 transition-colors duration-500"
            style={{
              background: isActive
                ? 'linear-gradient(to bottom, transparent, rgba(245,158,11,0.14))'
                : 'linear-gradient(to bottom, transparent, rgba(34,211,238,0.10))',
            }}
          />
          <div
            className="w-full h-px transition-colors duration-500"
            style={{
              backgroundColor: isActive
                ? 'rgba(251,191,36,0.65)'
                : 'rgba(34,211,238,0.52)',
              boxShadow: isActive
                ? '0 0 12px rgba(245,158,11,0.65)'
                : '0 0 10px rgba(34,211,238,0.52)',
            }}
          />
        </motion.div>
      )}

      {/* Localized Isolation / Repressurization Glow around Zone Industrielle */}
      <AnimatePresence>
        {isActive && (
          <motion.div
            key="holo-active-glow"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-0 z-[8]"
            style={{
              background: `radial-gradient(circle at ${leakSensor.xPct}% ${leakSensor.yPct}%, rgba(245,158,11,0.22) 0%, transparent 48%)`,
            }}
          />
        )}
        {isSuccess && (
          <motion.div
            key="holo-success-glow"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="pointer-events-none absolute inset-0 z-[8]"
            style={{
              background: `radial-gradient(circle at ${leakSensor.xPct}% ${leakSensor.yPct}%, rgba(16,185,129,0.24) 0%, transparent 56%)`,
            }}
          />
        )}
      </AnimatePresence>

      {/* Active Leak Trunk Highlight (drawn only during isolation/solved so blueprint pipes stay crisp) */}
      {(isActive || isSuccess) && (
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full z-10"
        >
          <path
            d={leakPathD}
            fill="none"
            stroke={isSuccess ? 'rgba(52,211,153,0.38)' : 'rgba(251,191,36,0.38)'}
            strokeWidth="1.3"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={leakPathD}
            fill="none"
            stroke={isSuccess ? '#34d399' : '#f59e0b'}
            strokeWidth="2.2"
            strokeDasharray={isSuccess ? 'none' : '6 4'}
            vectorEffect="non-scaling-stroke"
            style={isActive ? { animation: 'pipeFlow 0.9s linear infinite' } : undefined}
          />
        </svg>
      )}

      {/* Undistorted 1:1 Circular Isolation Valve Indicator during active valve closure */}
      <AnimatePresence>
        {isActive && (
          <motion.div
            key="holo-valve-lock"
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1, transition: { duration: 0.2, ease: EASE_OUT_EXPO } }}
            exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.18 } }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-20"
            style={{ left: `${valveMidXPct}%`, top: `${valveMidYPct}%` }}
          >
            <div className="w-6 h-6 rounded-full border-2 flex items-center justify-center bg-amber-950/95 border-amber-400 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.5)]">
              <Lock
                className={`w-3 h-3 transition-transform duration-300 ${
                  valvesClosed ? 'scale-100' : 'scale-90 opacity-80'
                }`}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top HUD Controls: Left Tactile Jour 14h / Nuit 03h Switch + Right Relevés Drawer Button */}
      <div
        className={`pointer-events-none absolute ${
          compact ? 'inset-x-3 lg:inset-x-9' : 'inset-x-3'
        } top-2.5 z-30 flex items-center justify-between gap-3`}
      >
        <div
          role="group"
          aria-label="Créneau horaire des relevés réseau"
          className="pointer-events-auto inline-flex items-center p-0.5 rounded-lg bg-[#040d17]/90 border border-cyan-400/30 backdrop-blur-xs shadow-[0_4px_14px_rgba(0,0,0,0.45)]"
        >
          <button
            type="button"
            data-testid="level3-mode-day"
            disabled={isActive || isSuccess}
            onClick={() => onChangeTimeMode('day')}
            aria-pressed={!isNight}
            className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md font-mono text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
              !isNight
                ? 'bg-sky-400/20 text-sky-100 border border-sky-300/45'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            } disabled:opacity-45 disabled:cursor-not-allowed`}
          >
            <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
            <span>14h00 · Jour</span>
          </button>

          <button
            type="button"
            data-testid="level3-mode-night"
            disabled={isActive || isSuccess}
            onClick={() => onChangeTimeMode('night')}
            aria-pressed={isNight}
            className={`relative inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md font-mono text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
              isNight
                ? 'bg-cyan-400/20 text-cyan-100 border border-cyan-300/55 shadow-[0_0_12px_rgba(34,211,238,0.2)]'
                : nudgeNightMode
                ? 'bg-cyan-500/20 text-cyan-100 border border-cyan-300/80 shadow-[0_0_16px_rgba(34,211,238,0.45)]'
                : 'text-slate-300 hover:text-white border border-transparent'
            } disabled:opacity-90`}
          >
            {nudgeNightMode && !isNight && (
              <motion.span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-0.5 rounded-md border border-cyan-300/80"
                animate={{ opacity: [0.9, 0.2, 0.9] }}
                transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
              />
            )}
            <Moon className="w-3.5 h-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
            <span>03h00 · Nuit</span>
          </button>
        </div>

        <button
          type="button"
          data-testid="level3-ledger-toggle"
          onClick={toggleLedger}
          aria-expanded={isLedgerOpen}
          aria-controls="level3-telemetry-drawer"
          className={`pointer-events-auto inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border font-mono text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
            isLedgerOpen
              ? 'bg-cyan-950/92 border-cyan-300/70 text-cyan-100'
              : 'bg-[#040d17]/88 border-cyan-400/35 text-slate-100 hover:border-cyan-300/70 hover:bg-[#071828]/92'
          }`}
        >
          {isLedgerOpen ? (
            <X className="w-3.5 h-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
          ) : (
            <List className="w-3.5 h-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
          )}
          <span>{isLedgerOpen ? 'Fermer' : 'Relevés'}</span>
        </button>
      </div>

      {/* Interactive Sensor Nodes (A–E) — All 5 readings visible simultaneously */}
      {LEVEL3_SENSORS.map((sensor) => {
        const isSelected = selectedSensor === sensor.id;
        const isAnomaly = sensor.id === LEVEL3_LEAK_SENSOR_ID;
        const isFailed = failedSensors.includes(sensor.id);
        const isLastFailed = isFailed && lastFailedSensor === sensor.id;
        const reading = getSensorReading(sensor, isNight ? 'night' : 'day');

        const calloutPositionClass =
          sensor.calloutSide === 'left'
            ? 'right-full mr-2.5 top-1/2 -translate-y-1/2'
            : sensor.calloutSide === 'top'
            ? 'bottom-full mb-2.5 left-1/2 -translate-x-1/2'
            : 'left-full ml-2.5 top-1/2 -translate-y-1/2';

        return (
          <div
            key={sensor.id}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-20"
            style={{ left: `${sensor.xPct}%`, top: `${sensor.yPct}%` }}
          >
            {/* Expanding amber lock-on rings on anomaly during active isolation */}
            {isAnomaly && isActive && (
              <>
                <motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[-9px] rounded-full border-2 border-amber-400/60"
                  animate={{ scale: [1, 1.95], opacity: [0.75, 0] }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
                />
                <motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[-4px] rounded-full border border-amber-300/45"
                  animate={{ scale: [1, 1.5], opacity: [0.55, 0] }}
                  transition={{ duration: 1.4, delay: 0.4, repeat: Infinity, ease: 'easeOut' }}
                />
              </>
            )}

            {/* Emerald repressurization wave on solve */}
            {isAnomaly && isSuccess && (
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-[-8px] rounded-full border-2 border-emerald-400/50"
                animate={{ scale: [1, 2.0], opacity: [0.65, 0] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
              />
            )}

            <button
              type="button"
              data-testid={`holo-sensor-${sensor.id}`}
              onClick={() => onSelectSensor(sensor.id)}
              disabled={repairPhase !== 'idle' || isFailed}
              aria-pressed={isSelected}
              aria-label={
                isFailed
                  ? `Capteur ${sensor.id} (${sensor.location}), écarté`
                  : `Capteur ${sensor.id} (${sensor.location}) à ${
                      isNight ? '03h00' : '14h00'
                    } : ${formatPressureBar(reading.pressureBar)}, ${reading.flowLpm} L/min`
              }
              className="relative group focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 rounded-full"
            >
              {/* Selection reticle ring */}
              {isSelected && repairPhase === 'idle' && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[-6px] rounded-full border border-dashed border-cyan-300/90"
                />
              )}

              <div
                className={`relative flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all duration-150 ${
                  isAnomaly && isActive
                    ? 'bg-amber-950/95 border-amber-400 scale-110 shadow-[0_0_18px_rgba(245,158,11,0.55)]'
                    : isAnomaly && isSuccess
                    ? 'bg-emerald-950/95 border-emerald-400 scale-110 shadow-[0_0_18px_rgba(52,211,153,0.55)]'
                    : isFailed
                    ? `bg-rose-950/85 border-rose-500/55 opacity-75 ${
                        isLastFailed && isErrorFlash ? 'animate-shake' : ''
                      }`
                    : isSelected
                    ? 'bg-cyan-950/95 border-cyan-300 scale-110 shadow-[0_0_18px_rgba(34,211,238,0.65)]'
                    : isNight
                    ? 'bg-[#081b2a]/95 border-cyan-400/75 hover:border-cyan-200 hover:scale-105 shadow-[0_0_12px_rgba(6,182,212,0.34)]'
                    : 'bg-[#0b1c2c]/92 border-sky-300/55 hover:border-sky-200 hover:scale-105 shadow-[0_0_10px_rgba(56,189,248,0.25)]'
                }`}
              >
                {isAnomaly && isActive ? (
                  <motion.div
                    animate={{ rotate: [0, -18, 18, -18, 0] }}
                    transition={{ duration: 0.75, repeat: Infinity }}
                  >
                    <Wrench className="w-4 h-4 text-amber-300" />
                  </motion.div>
                ) : isAnomaly && isSuccess ? (
                  <ShieldCheck className="w-4 h-4 text-emerald-300" />
                ) : isFailed ? (
                  <X className="w-4 h-4 text-rose-300" />
                ) : (
                  <span
                    className={`font-mono text-[13px] font-bold ${
                      isSelected ? 'text-white' : isNight ? 'text-cyan-200' : 'text-sky-100'
                    }`}
                  >
                    {sensor.id}
                  </span>
                )}
              </div>
            </button>

            {/* Compact Floating Holographic Telemetry Tag (always visible for immediate 5-sector comparison; neutral colors never spoil) */}
            {!isFailed && (
              <button
                type="button"
                tabIndex={-1}
                disabled={repairPhase !== 'idle'}
                onClick={() => onSelectSensor(sensor.id)}
                className={`hidden sm:flex flex-col text-left absolute ${calloutPositionClass} px-2.5 py-1 rounded-md border backdrop-blur-xs whitespace-nowrap transition-colors duration-200 ${
                  isAnomaly && isSuccess
                    ? 'bg-emerald-950/92 border-emerald-400/55 text-emerald-200'
                    : isAnomaly && isActive
                    ? 'bg-amber-950/92 border-amber-400/55 text-amber-200'
                    : isSelected
                    ? 'bg-[#061c2c]/96 border-cyan-300/85 text-white shadow-[0_4px_16px_rgba(0,0,0,0.55)]'
                    : isNight
                    ? 'bg-[#05111d]/92 border-cyan-500/35 text-slate-200 hover:border-cyan-300/65'
                    : 'bg-[#081523]/88 border-sky-400/25 text-slate-300 hover:border-sky-300/50'
                }`}
              >
                <span className="text-[10.5px] font-semibold leading-tight text-slate-200">
                  {sensor.location}
                </span>
                <motion.span
                  key={`${sensor.id}-${isNight ? 'night' : 'day'}-${isSuccess ? 'done' : 'live'}`}
                  initial={{ opacity: 0.25 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                  className={`font-mono text-[11px] font-bold tabular-nums leading-tight ${
                    isAnomaly && isSuccess
                      ? 'text-emerald-200'
                      : isNight
                      ? 'text-cyan-200'
                      : 'text-sky-200/90'
                  }`}
                >
                  {isAnomaly && isSuccess
                    ? 'Secteur isolé'
                    : `${formatPressureBar(reading.pressureBar)} · ${reading.flowLpm} L/min`}
                </motion.span>
              </button>
            )}
          </div>
        );
      })}

      {/* Optional Slide-Over Telemetry Ledger Drawer (glides over the right side of the map on demand) */}
      <AnimatePresence>
        {isLedgerOpen && (
          <>
            <motion.div
              key="ledger-backdrop"
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setIsLedgerOpen(false)}
              className="absolute inset-0 z-30 bg-[#020810]/45 backdrop-blur-[1px]"
            />

            <motion.aside
              key="ledger-drawer"
              id="level3-telemetry-drawer"
              data-testid="level3-telemetry-drawer"
              aria-label={`Relevés comparatifs des capteurs à ${isNight ? '03h00' : '14h00'}`}
              initial={{ x: '100%' }}
              animate={{ x: 0, transition: { duration: 0.2, ease: EASE_OUT_EXPO } }}
              exit={{ x: '100%', transition: { duration: 0.16, ease: EASE_OUT_EXPO } }}
              className={`absolute top-0 right-0 bottom-0 z-40 w-[285px] sm:w-[315px] max-w-[88%] ${
                compact ? 'rounded-r-lg lg:rounded-none' : 'rounded-r-lg'
              } overflow-hidden bg-[#06121e]/96 border-l border-cyan-400/30 shadow-[-12px_0_32px_rgba(0,0,0,0.65)] backdrop-blur-md flex flex-col`}
            >
              <div
                className={`flex items-center justify-between gap-2 ${
                  compact ? 'px-3.5 lg:pr-7' : 'px-3.5'
                } py-2.5 border-b border-white/[0.08]`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">
                    Relevés réseau · {isNight ? '03h00 (Nuit)' : '14h00 (Jour)'}
                  </div>
                  <div className="font-mono text-[10.5px] text-slate-400 tabular-nums">
                    Pression nominale : {formatPressureBar(LEVEL3_NOMINAL_PRESSURE_BAR)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsLedgerOpen(false)}
                  aria-label="Fermer le volet des relevés"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-[1fr_auto_auto] items-center gap-2 px-3.5 py-1.5 bg-[#091827]/90 border-b border-white/[0.07] font-mono text-[10.5px] font-semibold text-slate-400">
                <span>Secteur</span>
                <span className="w-14 text-right whitespace-nowrap">Pression</span>
                <span className="w-[66px] text-right whitespace-nowrap">Débit</span>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
                {LEVEL3_SENSORS.map((sensor) => {
                  const isSelected = selectedSensor === sensor.id;
                  const isAnomaly = sensor.id === LEVEL3_LEAK_SENSOR_ID;
                  const isFailed = failedSensors.includes(sensor.id);
                  const isLastFailed = isFailed && lastFailedSensor === sensor.id;
                  const reading = getSensorReading(sensor, isNight ? 'night' : 'day');

                  return (
                    <button
                      key={sensor.id}
                      type="button"
                      data-testid={`sensor-row-${sensor.id}`}
                      onClick={() => onSelectSensor(sensor.id)}
                      disabled={repairPhase !== 'idle' || isFailed}
                      aria-pressed={isSelected}
                      className={`w-full text-left px-3.5 py-2.5 transition-colors grid grid-cols-[1fr_auto_auto] items-center gap-2 ${
                        isAnomaly && isSuccess
                          ? 'bg-emerald-950/35'
                          : isFailed
                          ? `bg-rose-950/20 opacity-60 cursor-not-allowed ${
                              isLastFailed && isErrorFlash ? 'animate-shake' : ''
                            }`
                          : isSelected
                          ? 'bg-cyan-950/60 ring-1 ring-inset ring-cyan-400/45'
                          : 'hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center font-mono text-[11px] font-bold shrink-0 ${
                            isAnomaly && isSuccess
                              ? 'bg-emerald-400 text-slate-950'
                              : isFailed
                              ? 'bg-rose-950 text-rose-300 border border-rose-500/40'
                              : isSelected
                              ? 'bg-cyan-300 text-slate-950'
                              : 'bg-cyan-950 text-cyan-200 border border-cyan-400/40'
                          }`}
                        >
                          {sensor.id}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-white truncate">
                              {sensor.location}
                            </span>
                            {isFailed && (
                              <AlertCircle
                                className="w-3.5 h-3.5 text-rose-400 shrink-0"
                                aria-label="Secteur écarté"
                              />
                            )}
                            {isAnomaly && isSuccess && (
                              <CheckCircle2
                                className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                                aria-label="Fuite isolée"
                              />
                            )}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`w-14 text-right font-mono text-xs font-bold tabular-nums whitespace-nowrap ${
                          isFailed
                            ? 'text-rose-300'
                            : isAnomaly && isSuccess
                            ? 'text-emerald-300'
                            : isSelected
                            ? 'text-white'
                            : 'text-slate-200'
                        }`}
                      >
                        {formatPressureBar(reading.pressureBar)}
                      </span>
                      <span
                        className={`w-[66px] text-right font-mono text-xs font-bold tabular-nums whitespace-nowrap ${
                          isFailed
                            ? 'text-rose-300/80'
                            : isAnomaly && isSuccess
                            ? 'text-emerald-300'
                            : isNight
                            ? 'text-cyan-300'
                            : 'text-sky-200/90'
                        }`}
                      >
                        {formatNightFlowLpm(reading.flowLpm)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
