import React from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import { EASE_OUT_EXPO } from '../../utils/motion';
import {
  computeThresholdPositionPct,
  computeWaterColumnFillPct,
  type WaterColumnTone,
} from '../../utils/instrumentMath';

const WATER_COLUMN_IMG_SRC = '/v2/instruments/water-column.webp';

export interface WaterColumnTick {
  value: number;
  label: string;
  variant?: 'default' | 'ceiling' | 'baseline';
}

export interface WaterColumnGaugeProps {
  title: string;
  readoutText: string;
  readoutSubtext?: string;
  readoutTestId?: string;
  /** Numeric value in liters (null when unmeasured / idle) */
  valueLiters: number | null;
  maxLiters: number;
  /** Ceiling value rendered as a dashed rose hairline inside the glass */
  ceilingLiters: number;
  /** Optional secondary baseline (e.g. 12 000 L reference or 1 000 L midpoint) */
  baselineLiters?: number;
  ticks: readonly WaterColumnTick[];
  tone: WaterColumnTone;
  isAnimatingFast?: boolean;
  footerText: string;
  /** Keep header readout neutral white before validation verdict */
  neutralReadout?: boolean;
  /** Optional compact sizing for tighter modals */
  compact?: boolean;
}

/**
 * Unified physical laboratory glass water column gauge.
 * Renders the animated water column and threshold hairlines behind the transparent
 * hand-drawn glass reflections of `/v2/instruments/water-column.webp`.
 */
export default function WaterColumnGauge({
  title,
  readoutText,
  readoutSubtext,
  readoutTestId,
  valueLiters,
  maxLiters,
  ceilingLiters,
  baselineLiters,
  ticks,
  tone,
  isAnimatingFast = false,
  footerText,
  neutralReadout = false,
  compact = false,
}: WaterColumnGaugeProps) {
  const fillPct =
    tone === 'idle'
      ? 0
      : computeWaterColumnFillPct(valueLiters, maxLiters, { minVisiblePct: 5, maxClampPct: 96 });

  const ceilingPct = computeThresholdPositionPct(ceilingLiters, maxLiters);
  const baselinePct =
    baselineLiters !== undefined
      ? computeThresholdPositionPct(baselineLiters, maxLiters)
      : null;

  const readoutColor =
    tone === 'ok'
      ? 'text-emerald-300'
      : tone === 'alert'
      ? 'text-rose-300'
      : tone === 'testing' && !neutralReadout
      ? 'text-cyan-300'
      : 'text-slate-100';

  const liquidGradient =
    tone === 'alert'
      ? 'bg-gradient-to-t from-rose-700/95 via-rose-500/85 to-amber-300/80'
      : tone === 'ok'
      ? 'bg-gradient-to-t from-emerald-600/95 via-emerald-400/85 to-teal-200/80'
      : 'bg-gradient-to-t from-cyan-700/95 via-cyan-500/85 to-sky-200/80';

  const footerTone =
    tone === 'ok'
      ? 'text-emerald-300 font-semibold'
      : tone === 'alert'
      ? 'text-rose-300 font-semibold'
      : 'text-slate-400';

  return (
    <div
      className="flex md:flex-col items-center justify-between gap-2.5 w-full"
      role="meter"
      aria-label={title}
      aria-valuemin={0}
      aria-valuemax={maxLiters}
      aria-valuenow={valueLiters ?? 0}
      aria-valuetext={readoutText}
    >
      {/* Top Readout */}
      <div className="md:text-center min-w-0">
        <span className="block text-[11px] font-medium text-slate-300 leading-tight">
          {title}
        </span>
        <span
          data-testid={readoutTestId}
          className={`block text-base sm:text-lg font-mono tabular-nums font-bold mt-0.5 leading-tight ${readoutColor}`}
        >
          {readoutText}
        </span>
        {readoutSubtext && (
          <span className="block text-[10.5px] font-mono tabular-nums text-slate-400 mt-0.5">
            {readoutSubtext}
          </span>
        )}
      </div>

      {/* Physical Glass Cylinder + Pixel-Aligned Side Scale */}
      <div className="relative flex items-stretch gap-1.5 shrink-0">
        {/* Glass Column Shell (exact aspect ratio 624/2105 matching trimmed WebP) */}
        <div
          className={`relative aspect-[624/2105] shrink-0 select-none ${
            compact ? 'w-[52px] md:w-[56px]' : 'w-[56px] md:w-[62px]'
          }`}
        >
          {/* Interior Glass Chamber (measured exact interior: left 26%, width 48%, top 26.7%, bottom 17.6%) */}
          <div
            aria-hidden="true"
            className="absolute left-[26%] w-[48%] top-[26.7%] bottom-[17.6%] bg-[#070d16]/90 overflow-hidden shadow-[inset_0_2px_10px_rgba(0,0,0,0.85)]"
          >
            {/* Subtle vertical glass sheen behind fluid */}
            <div className="pointer-events-none absolute inset-y-0 left-1 w-1 bg-white/[0.06]" />

            {/* Optional Baseline Hairline */}
            {baselinePct !== null && (
              <div
                className="pointer-events-none absolute inset-x-0 border-t border-slate-400/45 z-10"
                style={{ bottom: `${baselinePct}%` }}
              />
            )}

            {/* Ceiling Hairline (Dashed Rose) */}
            <div
              className="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-rose-400 z-20"
              style={{ bottom: `${ceilingPct}%` }}
            />

            {/* Animated Liquid Fill (GPU compositor scaleY from bottom) */}
            <motion.div
              initial={false}
              animate={{ scaleY: fillPct / 100 }}
              transition={{
                duration: isAnimatingFast ? 0.12 : 0.42,
                ease: EASE_OUT_EXPO,
              }}
              style={{ transformOrigin: 'bottom' }}
              className={`absolute inset-0 z-[5] transition-colors duration-200 ${liquidGradient}`}
            >
              {/* Crisp liquid meniscus edge */}
              {fillPct > 0 && (
                <div className="absolute inset-x-0 top-0 h-[2px] bg-white/55" />
              )}
            </motion.div>
          </div>

          {/* Hand-drawn stainless steel & borosilicate glass asset layered OVER liquid so real glass highlights shine through */}
          <img
            src={WATER_COLUMN_IMG_SRC}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="relative z-10 w-full h-full object-contain pointer-events-none drop-shadow-[0_8px_14px_rgba(0,0,0,0.65)]"
          />
        </div>

        {/* Side Scale aligned 1:1 to the exact glass chamber (top 26.7%, bottom 17.6%) */}
        <div className="relative w-[54px] shrink-0 text-[10px] font-mono tabular-nums">
          <div className="absolute inset-x-0 top-[26.7%] bottom-[17.6%]">
            {ticks.map((tick) => {
              const pct = computeThresholdPositionPct(tick.value, maxLiters);
              const colorClass =
                tick.variant === 'ceiling'
                  ? 'text-rose-300 font-semibold'
                  : tick.variant === 'baseline'
                  ? 'text-slate-300'
                  : 'text-slate-400';

              return (
                <span
                  key={tick.value}
                  style={{ bottom: `${pct}%` }}
                  className={`absolute left-0 translate-y-1/2 leading-none whitespace-nowrap flex items-center gap-1 ${colorClass}`}
                >
                  <span
                    aria-hidden="true"
                    className={`inline-block w-1.5 h-px ${
                      tick.variant === 'ceiling'
                        ? 'bg-rose-400'
                        : tick.variant === 'baseline'
                        ? 'bg-slate-400/70'
                        : 'bg-slate-600'
                    }`}
                  />
                  <span>{tick.label}</span>
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Status Footer */}
      <div className="text-right md:text-center min-w-0">
        <span
          className={`inline-flex items-center gap-1 text-[10.5px] font-mono tabular-nums leading-tight ${footerTone}`}
        >
          {tone === 'ok' && <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
          {tone === 'alert' && (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{footerText}</span>
        </span>
      </div>
    </div>
  );
}
