import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion } from 'motion/react';
import { computeQuarterTurnProgress } from '../../utils/instrumentMath';

export const OUTLET_VALVE_BODY_SRC = '/v2/instruments/outlet-valve-body.webp';
export const OUTLET_VALVE_HANDLE_SRC = '/v2/instruments/outlet-valve-handle.webp';

const INTERACTIVE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A']);

export interface OutletQuarterTurnValveProps {
  /** Whether the lever is currently disabled (e.g., all 5 valves still open or none open) */
  disabled?: boolean;
  /** True while displaying a pressure/flow mismatch error (triggers mechanical safety rebound) */
  isError?: boolean;
  /** True once nominal flow (135 L/s) is reached and the outlet valve locks open horizontally */
  isLocked?: boolean;
  /** True during initial overdrive when the lever starts open (+90°) and must be closed first */
  isInitialOpen?: boolean;
  /** Concise accessible & caption label */
  label: string;
  /** Fires when the player clicks or drags the lever to +90° open */
  onTrigger: () => void;
  /** Fires when the player closes the lever back to 0° during `isInitialOpen` mode */
  onClose?: () => void;
  /** Notifies parent whenever the valve is physically open (mid-test pulse or locked) for downstream water flow */
  onOpenStateChange?: (isOpen: boolean) => void;
  /** Allow pressing Enter to actuate the lever when no other button is focused */
  hotkeyEnter?: boolean;
  className?: string;
}

/**
 * Physical inline quarter-turn outlet valve (`outlet-valve-body.webp` + rotating `outlet-valve-handle.webp`)
 * mounted directly on the horizontal output conduit toward HYDRA's servers.
 *
 * Mechanical convention:
 * - 0° (vertical, perpendicular to pipe) = CLOSED (outlet isolated, downstream sight-pipe empty)
 * - +90° (horizontal, aligned with pipe) = OPEN (releases flow downstream & triggers flowmeter test)
 *
 * Geometry calibrated from trimmed native WebPs:
 * - Body: 1440×539 (2026×759, aspect 2.6693), pipe centerline & central hub strictly at (50%, 50%)
 * - Handle: 554×2090 (aspect 0.2651), circular bottom pivot collar center strictly at (50%, 86.75%)
 */
export default function OutletQuarterTurnValve({
  disabled = false,
  isError = false,
  isLocked = false,
  isInitialOpen = false,
  label,
  onTrigger,
  onClose,
  onOpenStateChange,
  hotkeyEnter = false,
  className = '',
}: OutletQuarterTurnValveProps) {
  const pivotRef = useRef<HTMLDivElement>(null);
  const onTriggerRef = useRef(onTrigger);
  onTriggerRef.current = onTrigger;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [progress, setProgress] = useState(isLocked || isInitialOpen ? 1 : 0);
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const prevInitialOpenRef = useRef(isInitialOpen);

  const dragStartRef = useRef({ x: 0, y: 0 });
  const dragMovedRef = useRef(false);
  const triggeredDuringDragRef = useRef(false);
  const reboundTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearReboundTimer = useCallback(() => {
    if (reboundTimerRef.current) {
      clearTimeout(reboundTimerRef.current);
      reboundTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearReboundTimer();
  }, [clearReboundTimer]);

  useEffect(() => {
    if (isLocked) {
      clearReboundTimer();
      setIsDragging(false);
      setProgress(1);
    }
  }, [isLocked, clearReboundTimer]);

  useEffect(() => {
    if (prevInitialOpenRef.current && !isInitialOpen && !isLocked) {
      clearReboundTimer();
      setIsDragging(false);
      setProgress(0);
    } else if (!prevInitialOpenRef.current && isInitialOpen && !isLocked) {
      clearReboundTimer();
      setIsDragging(false);
      setProgress(1);
    }
    prevInitialOpenRef.current = isInitialOpen;
  }, [isInitialOpen, isLocked, clearReboundTimer]);

  const effectiveProgress = isLocked ? 1 : progress;
  const isPhysicallyOpen = isLocked || effectiveProgress >= 0.72;

  useEffect(() => {
    onOpenStateChange?.(isPhysicallyOpen);
  }, [isPhysicallyOpen, onOpenStateChange]);

  const isLockedRef = useRef(isLocked);
  isLockedRef.current = isLocked;

  const scheduleReboundIfUnlocked = useCallback(() => {
    clearReboundTimer();
    reboundTimerRef.current = setTimeout(() => {
      reboundTimerRef.current = null;
      if (!isLockedRef.current) {
        setProgress(0);
      }
    }, 1400);
  }, [clearReboundTimer]);

  useEffect(() => {
    if (isError && !isLocked && !reboundTimerRef.current) {
      scheduleReboundIfUnlocked();
    }
  }, [isError, isLocked, scheduleReboundIfUnlocked]);

  const engage = useCallback(() => {
    if (disabled && !isLocked) return;
    setIsDragging(false);
    setProgress(1);
    onTriggerRef.current();
    if (!isLockedRef.current) {
      scheduleReboundIfUnlocked();
    }
  }, [disabled, isLocked, scheduleReboundIfUnlocked]);

  const closeValve = useCallback(() => {
    if (disabled && !isLocked) return;
    clearReboundTimer();
    setIsDragging(false);
    setProgress(0);
    onCloseRef.current?.();
  }, [disabled, isLocked, clearReboundTimer]);

  useEffect(() => {
    if (!hotkeyEnter || disabled || isError || isLocked) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key !== 'Enter' ||
        e.repeat ||
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey
      ) {
        return;
      }
      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl &&
        (INTERACTIVE_TAGS.has(activeEl.tagName) || activeEl.isContentEditable)
      ) {
        return;
      }
      const openModals = document.querySelectorAll('[role="dialog"][aria-modal="true"]').length;
      if (openModals > 1) return;

      e.preventDefault();
      if (isInitialOpen) {
        closeValve();
      } else {
        engage();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hotkeyEnter, disabled, isError, isLocked, isInitialOpen, engage, closeValve]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || isLocked || isError) return;
    clearReboundTimer();
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    dragMovedRef.current = false;
    triggeredDuringDragRef.current = false;
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without capture
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isDragging || isLocked || triggeredDuringDragRef.current) return;
    const dist = Math.hypot(
      e.clientX - dragStartRef.current.x,
      e.clientY - dragStartRef.current.y
    );
    if (dist >= 6) {
      dragMovedRef.current = true;
    }
    const pivotRect = pivotRef.current?.getBoundingClientRect();
    if (!pivotRect) return;
    const cx = pivotRect.left + pivotRect.width / 2;
    const cy = pivotRect.top + pivotRect.height / 2;
    const nextProgress = computeQuarterTurnProgress(e.clientX - cx, e.clientY - cy);
    setProgress(nextProgress);

    if (isInitialOpen) {
      if (nextProgress <= 0.15) {
        triggeredDuringDragRef.current = true;
        closeValve();
      }
    } else if (nextProgress >= 0.85) {
      triggeredDuringDragRef.current = true;
      engage();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isDragging) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    setIsDragging(false);
    if (triggeredDuringDragRef.current) return;

    if (!dragMovedRef.current) {
      // Direct single click smoothly actuates the quarter-turn lever
      if (isInitialOpen) {
        closeValve();
      } else {
        engage();
      }
      return;
    }

    if (isInitialOpen) {
      if (progress <= 0.5) {
        closeValve();
      } else {
        setProgress(1);
      }
      return;
    }

    if (progress >= 0.5) {
      engage();
    } else {
      setProgress(0);
    }
  };

  const handlePointerCancel = () => {
    if (!isDragging) return;
    setIsDragging(false);
    if (!isLocked) setProgress(isInitialOpen ? 1 : 0);
  };

  const handleKeyDownLocal = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled || isLocked || isError) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (isInitialOpen) {
        closeValve();
      } else {
        engage();
      }
    }
  };

  // Subtle ±7° hover preview tilt invites quarter-turn interaction (clockwise to open, counter-clockwise to close)
  const hoverNudgeDeg =
    !disabled && !isLocked && !isError && !isDragging && isHovered
      ? isInitialOpen && effectiveProgress === 1
        ? -7
        : !isInitialOpen && effectiveProgress === 0
        ? 7
        : 0
      : 0;
  const angleDeg = effectiveProgress * 90 + hoverNudgeDeg;

  const isInteractive = !disabled && !isLocked && !isError;

  return (
    <div
      className={`relative aspect-[2026/759] select-none ${className}`}
      data-testid="outlet-quarter-turn-valve"
      data-valve-open={isPhysicallyOpen ? 'true' : 'false'}
      data-angle-deg={Math.round(angleDeg)}
    >
      {/* Fixed Inline Stainless Steel Flanged Valve Housing */}
      <img
        src={OUTLET_VALVE_BODY_SRC}
        alt="Vanne de sortie quart-de-tour sur la conduite"
        referrerPolicy="no-referrer"
        draggable={false}
        className={`w-full h-full object-contain pointer-events-none transition-[filter] duration-300 ${
          isLocked
            ? 'drop-shadow-[0_0_12px_rgba(16,185,129,0.28)]'
            : isError
            ? 'drop-shadow-[0_0_12px_rgba(244,63,94,0.34)]'
            : isInitialOpen
            ? 'drop-shadow-[0_0_14px_rgba(251,191,36,0.32)]'
            : 'drop-shadow-[0_5px_12px_rgba(0,0,0,0.65)]'
        }`}
      />

      {/* Subtle 90° Clockwise Quarter-Arc Motion Guide (opening) */}
      {!isLocked && !isInitialOpen && effectiveProgress < 0.25 && (
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          className={`pointer-events-none absolute left-1/2 top-1/2 -translate-y-full w-[48%] aspect-square overflow-visible transition-opacity duration-200 ${
            disabled
              ? 'opacity-20'
              : isHovered
              ? 'opacity-90'
              : 'opacity-45'
          }`}
        >
          <path
            d="M 22.6 21.2 A 82 82 0 0 1 69.5 56.5"
            fill="none"
            stroke={isError ? '#fb7185' : disabled ? '#94a3b8' : '#e6cd88'}
            strokeWidth="2.1"
            strokeDasharray="4.5 5"
            strokeLinecap="round"
          />
          <path
            d="M 61.6 52.6 L 69.5 56.5 L 69.4 47.7"
            fill="none"
            stroke={isError ? '#fb7185' : disabled ? '#94a3b8' : '#e6cd88'}
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {/* Prominent 90° Counter-Clockwise Quarter-Arc Motion Guide (closing initial overdrive) */}
      {!isLocked && isInitialOpen && effectiveProgress > 0.75 && (
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          className={`pointer-events-none absolute left-1/2 top-1/2 -translate-y-full w-[48%] aspect-square overflow-visible transition-opacity duration-200 ${
            isHovered ? 'opacity-100' : 'opacity-80'
          }`}
        >
          <path
            d="M 22.6 21.2 A 82 82 0 0 1 69.5 56.5"
            fill="none"
            stroke="#fbbf24"
            strokeWidth="2.3"
            strokeDasharray="4.5 5"
            strokeLinecap="round"
          />
          <path
            d="M 30.5 18.8 L 22.6 21.2 L 28.1 27.4"
            fill="none"
            stroke="#fbbf24"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {/* Concentric Pivot Reference & Rotating Quarter-Turn Mechanical Handle */}
      <div
        ref={pivotRef}
        data-testid="outlet-valve-pivot"
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[20%] aspect-square pointer-events-none z-20"
      >
        {/* Subtle emerald lock ring or amber readiness halo right around the pivot collar */}
        <span
          aria-hidden="true"
          className={`absolute -inset-1.5 rounded-full transition-all duration-300 ${
            isLocked
              ? 'bg-emerald-400/20 ring-1 ring-emerald-400/55 shadow-[0_0_14px_rgba(52,211,153,0.45)]'
              : isError
              ? 'bg-rose-500/20 ring-1 ring-rose-400/60 shadow-[0_0_14px_rgba(244,63,94,0.45)]'
              : isInitialOpen
              ? 'bg-amber-400/20 ring-1 ring-amber-300/75 shadow-[0_0_16px_rgba(251,191,36,0.5)] animate-pulse'
              : isHovered && isInteractive
              ? 'bg-amber-300/15 ring-1 ring-amber-300/45 shadow-[0_0_14px_rgba(251,191,36,0.3)]'
              : 'opacity-0'
          }`}
        />

        {/* Rotating Handle Assembly: circular collar diameter = 100% width = pivotRef square -> bottom-0 left-0 centers collar at (50%, 50%) */}
        <motion.button
          type="button"
          disabled={disabled || isLocked}
          aria-label={label}
          aria-pressed={isPhysicallyOpen}
          data-testid="outlet-valve-lever-btn"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onKeyDown={handleKeyDownLocal}
          animate={{ rotate: angleDeg }}
          transition={
            isDragging
              ? { duration: 0 }
              : { type: 'spring', stiffness: 260, damping: 20, mass: 0.9 }
          }
          style={{
            transformOrigin: '50% 83.5%',
          }}
          className={`pointer-events-auto absolute left-0 bottom-0 w-full aspect-[802/2418] p-0 bg-transparent border-0 touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/90 rounded-full ${
            isLocked
              ? 'cursor-default'
              : disabled
              ? 'cursor-not-allowed opacity-65 grayscale-[30%]'
              : isDragging
              ? 'cursor-grabbing'
              : 'cursor-grab'
          }`}
        >
          {/* Invisible expanded hit pad for comfortable 44px+ touch/click targeting */}
          <span
            aria-hidden="true"
            className="absolute -inset-x-3 -inset-y-2 rounded-full"
          />
          <img
            src={OUTLET_VALVE_HANDLE_SRC}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            draggable={false}
            className={`relative w-full h-full object-contain pointer-events-none transition-[filter] duration-200 ${
              isHovered && isInteractive
                ? 'brightness-110 drop-shadow-[0_4px_10px_rgba(251,191,36,0.28)]'
                : 'drop-shadow-[0_4px_8px_rgba(0,0,0,0.75)]'
            }`}
          />
        </motion.button>
      </div>
    </div>
  );
}
