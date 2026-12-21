import React, { useState, useId, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { EASE_OUT_EXPO } from '../../utils/motion';
import {
  computeFlowGaugeFillPct,
  computeThresholdPositionPct,
  getFlowmeterInspectionCopy,
  type FlowMeterState,
} from '../../utils/instrumentMath';

export const FLOWMETER_INLINE_IMG_SRC = '/v2/instruments/flowmeter-inline.webp';

export interface InlineFlowmeterProps {
  /** Measured flow in L/s (null = offline / waiting for pressurization) */
  measuredFlow: number | null;
  targetFlow: number;
  maxFlow: number;
  meterState: FlowMeterState;
  unit?: string;
  /** Compact conduit variant for secondary screens like Dossier #1 */
  variant?: 'interactive' | 'conduit';
  /** Short readout text when in conduit variant (e.g. "50×") */
  conduitReadout?: string;
  conduitTone?: 'idle' | 'active' | 'ok' | 'alert';
  /** Readout shown while no flow circulates (default '---'; '0' for a physically closed outlet) */
  idleReadout?: string;
  className?: string;
}

/** Smoothly counts the LCD readout up from 0 (or the previous value) to a new measured flow,
 *  and smoothly counts down to 0 when isolating an active circuit (`idleReadout === '0'`). */
function useCountUpReadout(
  target: number | null,
  idleReadout: string,
  durationMs = 700
): number | null {
  const [display, setDisplay] = useState<number | null>(target);
  const displayRef = useRef<number | null>(target);

  useEffect(() => {
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (target === null) {
      const from = displayRef.current;
      if (idleReadout === '0' && !reduceMotion && typeof from === 'number' && from > 0) {
        let rafId = 0;
        const start = performance.now();
        const dropMs = 350;
        const tickDown = (now: number) => {
          const t = Math.min(1, (now - start) / dropMs);
          const eased = 1 - Math.pow(1 - t, 3);
          const value = Math.round(from * (1 - eased));
          if (t < 1) {
            displayRef.current = value;
            setDisplay(value);
            rafId = requestAnimationFrame(tickDown);
          } else {
            displayRef.current = null;
            setDisplay(null);
          }
        };
        rafId = requestAnimationFrame(tickDown);
        return () => cancelAnimationFrame(rafId);
      }
      displayRef.current = null;
      setDisplay(null);
      return;
    }

    const from = displayRef.current ?? 0;
    if (reduceMotion || from === target) {
      displayRef.current = target;
      setDisplay(target);
      return;
    }
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const value = Math.round(from + (target - from) * eased);
      displayRef.current = value;
      setDisplay(value);
      if (t < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, idleReadout, durationMs]);

  return display;
}

/**
 * Physical inline pipe flowmeter housing (`/v2/instruments/flowmeter-inline.webp`)
 * with live recessed LCD screen (digital readout + calibrated target bar) and status LED
 * rendered directly inside the instrument bezel.
 *
 * Measured geometry on trimmed 1440×733 (2026×1031) orthographic asset:
 * - LCD screen window: left 35.88%, top 49.95%, width 27.59%, height 33.75%
 * - LED bezel circle: center (66.48%, 47.20%), width 2.3% (square)
 * - Horizontal pipe centerline: 67.36%
 */
export default function InlineFlowmeter({
  measuredFlow,
  targetFlow,
  maxFlow,
  meterState,
  unit = 'L/s',
  variant = 'interactive',
  conduitReadout = '50×',
  conduitTone = 'active',
  idleReadout = '---',
  className = '',
}: InlineFlowmeterProps) {
  const tooltipId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const displayedFlow = useCountUpReadout(
    variant === 'interactive' ? measuredFlow : null,
    idleReadout
  );
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [tooltipPos, setTooltipPos] = useState<{ left: number; top: number; arrowOffset: number } | null>(null);
  const showTooltip = variant === 'interactive' && (isHovered || isFocused || isPinned);

  const updateTooltipPos = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const halfWidth = Math.min(288, window.innerWidth - 32) / 2;
    const rawCenterX = rect.left + rect.width / 2;
    const clampedLeft = Math.max(
      halfWidth + 12,
      Math.min(window.innerWidth - halfWidth - 12, rawCenterX)
    );
    const arrowOffset = Math.max(-halfWidth + 20, Math.min(halfWidth - 20, rawCenterX - clampedLeft));
    // Anchor right above the top bezel of the metal housing (~28% down from PNG top, below the tall antenna tip)
    const top = Math.max(72, rect.top + rect.height * 0.28 - 10);
    setTooltipPos({ left: clampedLeft, top, arrowOffset });
  }, []);

  useEffect(() => {
    if (!showTooltip) return;
    updateTooltipPos();
    window.addEventListener('resize', updateTooltipPos);
    window.addEventListener('scroll', updateTooltipPos, { passive: true, capture: true });
    return () => {
      window.removeEventListener('resize', updateTooltipPos);
      window.removeEventListener('scroll', updateTooltipPos, { capture: true });
    };
  }, [showTooltip, updateTooltipPos]);

  useEffect(() => {
    if (!isPinned) return;
    const handleOutside = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setIsPinned(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPinned(false);
        setIsHovered(false);
        setIsFocused(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isPinned]);

  if (variant === 'conduit') {
    const ledClass =
      conduitTone === 'ok'
        ? 'bg-emerald-400 shadow-[0_0_8px_2px_rgba(52,211,153,0.85)]'
        : conduitTone === 'alert'
        ? 'bg-rose-500 shadow-[0_0_8px_2px_rgba(244,63,94,0.85)]'
        : conduitTone === 'active'
        ? 'bg-cyan-400 shadow-[0_0_8px_2px_rgba(34,211,238,0.8)]'
        : 'bg-slate-800';

    const screenTextClass =
      conduitTone === 'ok'
        ? 'text-emerald-300'
        : conduitTone === 'alert'
        ? 'text-rose-300'
        : conduitTone === 'active'
        ? 'text-cyan-300'
        : 'text-slate-500';

    return (
      <div
        className={`relative aspect-[2026/1031] select-none shrink-0 ${className}`}
        aria-hidden="true"
      >
        <img
          src={FLOWMETER_INLINE_IMG_SRC}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain pointer-events-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.75)]"
        />
        <div className="absolute left-[35.88%] top-[49.95%] w-[27.59%] h-[33.75%] flex items-center justify-center rounded-[2px] overflow-hidden bg-[#060b12]/80">
          <span className={`font-mono font-bold tabular-nums text-[9px] leading-none tracking-tight ${screenTextClass}`}>
            {conduitReadout}
          </span>
        </div>
        <span
          className={`absolute left-[66.48%] top-[47.20%] w-[2.35%] aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-200 ${ledClass}`}
        />
      </div>
    );
  }

  const fillPct = computeFlowGaugeFillPct(measuredFlow, maxFlow);
  const targetPct = computeThresholdPositionPct(targetFlow, maxFlow);

  const ledClass =
    meterState === 'ok'
      ? 'bg-emerald-400/95 shadow-[0_0_12px_3px_rgba(52,211,153,0.9)]'
      : meterState === 'over'
      ? 'bg-rose-500/95 shadow-[0_0_12px_3px_rgba(244,63,94,0.9)]'
      : meterState === 'under'
      ? 'bg-sky-400/95 shadow-[0_0_12px_3px_rgba(56,189,248,0.9)]'
      : 'bg-transparent';

  const digitColor =
    meterState === 'ok'
      ? 'text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.55)]'
      : meterState === 'over'
      ? 'text-rose-400 drop-shadow-[0_0_10px_rgba(244,63,94,0.5)]'
      : meterState === 'under'
      ? 'text-sky-400 drop-shadow-[0_0_8px_rgba(56,189,248,0.45)]'
      : idleReadout === '0'
      ? 'text-slate-400'
      : 'text-slate-600';

  const barGradient =
    meterState === 'over'
      ? 'bg-gradient-to-r from-rose-600 to-rose-400'
      : meterState === 'ok'
      ? 'bg-gradient-to-r from-emerald-600 to-emerald-400'
      : 'bg-gradient-to-r from-blue-600 to-cyan-400';

  const screenGlow =
    meterState === 'ok'
      ? 'shadow-[inset_0_0_16px_rgba(16,185,129,0.22)]'
      : meterState === 'over'
      ? 'shadow-[inset_0_0_16px_rgba(244,63,94,0.24)]'
      : meterState === 'under'
      ? 'shadow-[inset_0_0_14px_rgba(56,189,248,0.18)]'
      : 'shadow-[inset_0_2px_10px_rgba(0,0,0,0.85)]';

  const inspection = getFlowmeterInspectionCopy(measuredFlow, targetFlow, unit);

  const tooltipTitleTone =
    inspection.tone === 'ok'
      ? 'text-emerald-300'
      : inspection.tone === 'over'
      ? 'text-rose-300'
      : inspection.tone === 'under'
      ? 'text-sky-300'
      : 'text-cyan-300';

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      onMouseEnter={() => {
        updateTooltipPos();
        setIsHovered(true);
      }}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => {
        updateTooltipPos();
        setIsFocused(true);
      }}
      onBlur={() => setIsFocused(false)}
      onClick={() => {
        updateTooltipPos();
        setIsPinned((prev) => !prev);
      }}
      className={`relative aspect-[2026/1031] select-none cursor-help rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70 ${className}`}
      role="meter"
      aria-label="Débitmètre en ligne sur le collecteur"
      aria-describedby={showTooltip ? tooltipId : undefined}
      aria-valuemin={0}
      aria-valuemax={maxFlow}
      aria-valuenow={measuredFlow ?? 0}
      aria-valuetext={
        measuredFlow === null
          ? `Aucun débit mesuré (${idleReadout === '---' ? 'capteur en veille' : `${idleReadout} ${unit}`}), cible ${targetFlow} ${unit}`
          : `${measuredFlow} ${unit} mesurés, cible ${targetFlow} ${unit}`
      }
      data-testid="inline-flowmeter"
    >
      {/* Discreet Diegetic Inspection Tooltip rendered via portal above all pipe/flange stacking contexts */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {showTooltip && tooltipPos && (
              <motion.div
                id={tooltipId}
                role="tooltip"
                style={{
                  position: 'fixed',
                  left: tooltipPos.left,
                  top: tooltipPos.top,
                  zIndex: 99999,
                }}
                initial={{ opacity: 0, x: '-50%', y: 'calc(-100% + 4px)', scale: 0.98 }}
                animate={{ opacity: 1, x: '-50%', y: '-100%', scale: 1 }}
                exit={{ opacity: 0, x: '-50%', y: 'calc(-100% + 3px)', scale: 0.98 }}
                transition={{ duration: 0.14, ease: EASE_OUT_EXPO }}
                data-testid="flowmeter-tooltip"
                className="pointer-events-none w-64 sm:w-72 max-w-[calc(100vw-2rem)]"
              >
                <div className="relative rounded-xl px-3 py-2 text-left bg-[#0e121a]/95 bd-chassis border border-white/[0.12]">
                  <span
                    className={`block text-[10px] font-mono font-semibold uppercase tracking-[0.13em] tabular-nums ${tooltipTitleTone}`}
                  >
                    {inspection.statusLabel}
                  </span>
                  <p className="text-[11.5px] text-slate-200 leading-snug mt-0.5">
                    {inspection.detail}
                  </p>
                  <svg
                    aria-hidden="true"
                    width="14"
                    height="8"
                    viewBox="0 0 14 8"
                    style={{ left: `calc(50% + ${tooltipPos.arrowOffset}px)` }}
                    className="pointer-events-none absolute top-full -translate-x-1/2 block"
                  >
                    <path d="M0.5 0 H13.5 L7 6.5 Z" fill="#0c1017" />
                    <path
                      d="M0.5 0.5 L7 7 L13.5 0.5"
                      fill="none"
                      stroke="rgba(255, 255, 255, 0.12)"
                      strokeWidth="1"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
      {/* Physical Flowmeter Housing PNG */}
      <img
        src={FLOWMETER_INLINE_IMG_SRC}
        alt="Débitmètre hydraulique monté sur la conduite"
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain pointer-events-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
      />

      {/* Live Status LED centered strictly inside the painted bezel socket (66.48%, 47.20%) */}
      <span
        aria-hidden="true"
        className={`absolute left-[66.48%] top-[47.20%] w-[2.3%] aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-300 ${ledClass}`}
      />

      {/* Recessed LCD Screen Window */}
      <div
        className={`absolute left-[35.88%] top-[49.95%] w-[27.59%] h-[33.75%] rounded-[4px] bg-[#070d14] overflow-hidden flex flex-col justify-between px-1 py-[2px] sm:px-1.5 sm:py-[3px] ${screenGlow}`}
      >
        {/* Subtle LCD scanline sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.06)_0%,transparent_38%,rgba(0,0,0,0.28)_100%)]"
        />

        {/* Digital Readout Row */}
        <div className="relative z-10 flex items-baseline justify-between gap-1 leading-none">
          <motion.span
            key={measuredFlow ?? 'offline'}
            initial={{ scale: 1.06, opacity: 0.72 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
            data-testid="flowmeter-readout"
            className={`font-mono font-black tabular-nums tracking-tight text-xs sm:text-sm md:text-[16px] lg:text-[17px] leading-none ${digitColor}`}
          >
            {displayedFlow === null ? idleReadout : displayedFlow}
          </motion.span>
          <span className="font-mono font-bold text-[7px] sm:text-[8px] uppercase tracking-wider text-slate-400">
            {unit}
          </span>
        </div>

        {/* Embedded Calibrated Target Gauge inside the LCD */}
        <div className="relative z-10 w-full flex flex-col gap-[3px]">
          <div className="relative w-full h-1.5 rounded-full bg-slate-900 border border-white/10">
            <div className="w-full h-full rounded-full overflow-hidden">
              <motion.div
                initial={false}
                animate={{ scaleX: fillPct / 100 }}
                transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
                style={{ transformOrigin: 'left' }}
                className={`w-full h-full ${barGradient}`}
              />
            </div>
            {/* Target Notch */}
            <span
              aria-hidden="true"
              style={{ left: `${targetPct}%` }}
              className="absolute -top-0.5 -bottom-0.5 w-[2px] -translate-x-1/2 bg-emerald-400 rounded-full shadow-[0_0_6px_rgba(52,211,153,0.9)]"
            />
          </div>

          <div className="flex items-center justify-between gap-1 text-[5.5px] sm:text-[6px] md:text-[6.5px] font-mono tabular-nums tracking-[-0.02em] whitespace-nowrap leading-none text-slate-500">
            <span>0</span>
            <span className="text-emerald-400/90 font-semibold">
              Cible {targetFlow}
            </span>
            <span>{maxFlow}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
