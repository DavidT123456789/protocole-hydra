import React, { useState, useEffect, useId, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { AudioLines, Square, VolumeX } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { EASE_OUT_EXPO, EASE_IN_OUT } from '../utils/motion';
import { getNaiaEmotionTheme, type NaiaEmotion } from '../utils/naiaTheme';

export interface NaiaAvatarProps {
  emotion?: NaiaEmotion;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  isSpeaking?: boolean;
  isMuted?: boolean;
  tooltipBoundaryRef?: React.RefObject<HTMLElement | null>;
  onToggleSpeech?: (e: React.MouseEvent | React.KeyboardEvent) => void;
  disableTooltip?: boolean;
  hasUnread?: boolean;
  onActivate?: (e: React.MouseEvent | React.KeyboardEvent) => void;
  ariaLabel?: string;
  ariaExpanded?: boolean;
  statusNote?: string;
}

/**
 * Expressive SVG droplet-bot mascot representing NAÏA, with hover micro-interaction,
 * click-to-speak voice synthesis trigger, and an identity + live status tooltip rendered via fixed portal.
 */
export function NaiaAvatar({
  emotion = 'neutral',
  size = 'md',
  isSpeaking = false,
  isMuted = false,
  tooltipBoundaryRef,
  onToggleSpeech,
  disableTooltip = false,
  hasUnread = false,
  onActivate,
  ariaLabel,
  ariaExpanded,
  statusNote,
}: NaiaAvatarProps) {
  const gradId = useId();
  const prefersReducedMotion = useReducedMotion();
  const theme = getNaiaEmotionTheme(emotion);
  const dims =
    size === 'xs'
      ? 'w-6 h-8'
      : size === 'sm'
      ? 'w-8 h-11'
      : size === 'lg'
      ? 'w-12 h-16 sm:w-14 sm:h-[74px]'
      : size === 'xl'
      ? 'w-16 h-[84px] sm:w-[74px] sm:h-[98px]'
      : 'w-9 h-12 sm:w-10 sm:h-13';

  const isLargeAvatar = size === 'xl' || size === 'lg';
  const [isHovered, setIsHovered] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const isOpen = isHovered || isPinned;
  const isTooltipOpen = !disableTooltip && isOpen;
  const isActive = isOpen || isSpeaking || hasUnread;

  const avatarRef = useRef<HTMLButtonElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [tooltipPos, setTooltipPos] = useState({ top: 0, left: 0, arrowLeft: 128, placeBelow: false });

  const updatePosition = useCallback(() => {
    if (!avatarRef.current) return;
    const rect = avatarRef.current.getBoundingClientRect();
    const boundaryRect = tooltipBoundaryRef?.current?.getBoundingClientRect() ?? null;
    const tooltipWidth = 256; // w-64 = 16rem = 256px
    const halfTooltip = tooltipWidth / 2;
    const avatarCenterX = rect.left + rect.width / 2;

    let targetLeft = boundaryRect
      ? Math.max(boundaryRect.left + halfTooltip, avatarCenterX)
      : avatarCenterX;

    if (targetLeft + halfTooltip > window.innerWidth - 16) {
      targetLeft = window.innerWidth - 16 - halfTooltip;
    } else if (targetLeft - halfTooltip < 16) {
      targetLeft = 16 + halfTooltip;
    }

    const tooltipLeftEdge = targetLeft - halfTooltip;
    const arrowLeft = avatarCenterX - tooltipLeftEdge;

    const anchorTop = boundaryRect ? Math.min(rect.top, boundaryRect.top) : rect.top;
    const anchorBottom = boundaryRect ? Math.max(rect.bottom, boundaryRect.bottom) : rect.bottom;
    const placeBelow = anchorTop < 165;

    setTooltipPos({
      top: placeBelow ? anchorBottom : anchorTop,
      left: targetLeft,
      arrowLeft: Math.max(18, Math.min(tooltipWidth - 18, arrowLeft)),
      placeBelow,
    });
  }, [tooltipBoundaryRef]);

  useEffect(() => {
    if (!isTooltipOpen) return;
    updatePosition();
    window.addEventListener('scroll', updatePosition, { passive: true, capture: true });
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, { capture: true });
      window.removeEventListener('resize', updatePosition);
    };
  }, [isTooltipOpen, updatePosition]);

  useEffect(() => {
    if (disableTooltip || !isPinned) return;
    const handleOutside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (avatarRef.current?.contains(target) || tooltipRef.current?.contains(target)) return;
      setIsPinned(false);
      setIsHovered(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPinned(false);
        setIsHovered(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [disableTooltip, isPinned]);

  const handleActivate = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    if (onActivate) {
      onActivate(e);
      return;
    }
    if (onToggleSpeech) {
      onToggleSpeech(e);
      return;
    }
    if (disableTooltip) return;
    setIsPinned((prev) => {
      const next = !prev;
      if (!next) setIsHovered(false);
      return next;
    });
  };

  return (
    <>
      <button
        ref={avatarRef}
        type="button"
        aria-expanded={ariaExpanded ?? (disableTooltip ? undefined : isTooltipOpen)}
        aria-pressed={onToggleSpeech ? isSpeaking : undefined}
        aria-label={
          ariaLabel ??
          (onToggleSpeech
            ? isMuted
              ? 'Son coupé : activez le son dans la barre du haut pour écouter NAÏA'
              : isSpeaking
              ? 'NAÏA — Arrêter la lecture vocale'
              : 'NAÏA — Cliquer pour écouter le message'
            : `NAÏA — Votre alliée IA (${theme.statusLabel})`)
        }
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocus={() => setIsHovered(true)}
        onBlur={() => setIsHovered(false)}
        onMouseDown={(e) => e.preventDefault()}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={handleActivate}
        className={`group relative ${dims} shrink-0 flex items-center justify-center select-none cursor-pointer bg-transparent border-0 p-0 focus:outline-none focus-visible:outline-none ${
          isLargeAvatar ? 'rounded-full focus-visible:ring-2 focus-visible:ring-cyan-300/70' : ''
        }`}
      >
        <div
          className={`w-full h-full relative flex items-center justify-center ${
            prefersReducedMotion ? '' : 'naia-float'
          }`}
        >
          <motion.div
            animate={
              prefersReducedMotion
                ? { scale: isActive ? 1.05 : 1 }
                : isOpen
                ? { y: -3, scale: 1.1, rotate: [null, -6, 5, -2, 0] }
                : { y: 0, scale: 1, rotate: 0 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.15 }
                : isOpen
                ? {
                    y: { duration: 0.3, ease: EASE_OUT_EXPO },
                    scale: { duration: 0.3, ease: EASE_OUT_EXPO },
                    rotate: { duration: 0.42, ease: 'easeInOut' },
                  }
                : { duration: 0.3, ease: EASE_OUT_EXPO }
            }
            className="w-full h-full relative flex items-center justify-center"
          >
            <div
              className={`w-full h-full relative flex items-center justify-center ${
                isSpeaking && !prefersReducedMotion ? 'naia-speak-bob' : ''
              }`}
            >
              {isLargeAvatar ? (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-1.5 rounded-full bg-[radial-gradient(ellipse_58%_64%_at_50%_58%,rgba(2,6,23,0.72)_0%,rgba(2,6,23,0.26)_55%,transparent_78%)]"
                  />
                  <div
                    aria-hidden="true"
                    style={{
                      background: `radial-gradient(ellipse 56% 62% at 50% 56%, ${theme.stroke}48 0%, ${theme.stroke}1c 48%, transparent 78%)`,
                    }}
                    className={`pointer-events-none absolute -inset-1 rounded-full transition-all duration-300 ${
                      isActive ? 'scale-115 opacity-100' : 'scale-100 opacity-80'
                    }`}
                  />
                </>
              ) : (
                <div
                  className={`absolute inset-x-0.5 inset-y-1.5 rounded-full blur-md transition-all duration-300 pointer-events-none ${theme.glow} ${
                    isActive ? 'scale-125 opacity-100' : 'scale-100 opacity-85'
                  } group-focus-visible:scale-150 group-focus-visible:opacity-100`}
                />
              )}
              <svg
                viewBox="10 0 44 59"
                className={`w-full h-full relative z-10 overflow-visible ${
                  isLargeAvatar
                    ? ''
                    : `transition-[filter] duration-300 ${theme.dropShadow} ${theme.focusDropShadow}`
                }`}
              >
                <defs>
                  <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1e293b" />
                    <stop offset="100%" stopColor="#0f172a" />
                  </linearGradient>
                </defs>

                {/* Antenna */}
                <line x1="32" y1="10" x2="32" y2="4" stroke={theme.stroke} strokeWidth="2" strokeLinecap="round" />
                {isActive && !prefersReducedMotion && (
                  <circle
                    cx="32"
                    cy="4"
                    r="2.6"
                    fill="none"
                    stroke={theme.antenna}
                    strokeWidth="1.2"
                    className="naia-antenna-ring"
                    style={{
                      transformOrigin: '32px 4px',
                      animationDuration: isSpeaking ? '0.75s' : '1s',
                    }}
                  />
                )}
                <circle
                  cx="32"
                  cy="4"
                  r="2.6"
                  fill={theme.antenna}
                  opacity={prefersReducedMotion ? 0.9 : undefined}
                  className={
                    prefersReducedMotion
                      ? undefined
                      : isActive || emotion === 'alert'
                      ? 'naia-antenna-active'
                      : 'naia-antenna-idle'
                  }
                  style={{ transformOrigin: '32px 4px' }}
                />

                {/* Cyber Water-Drop Silhouette */}
                <path
                  d="M32 9 C32 9 50 25 50 38.5 C50 48.7 41.9 56 32 56 C22.1 56 14 48.7 14 38.5 C14 25 32 9 32 9 Z"
                  fill={`url(#${gradId})`}
                  stroke={theme.stroke}
                  strokeWidth={isActive ? '2.5' : '2.2'}
                />

                {/* Specular Water Highlight */}
                <path
                  d="M25 19 C22 23 19.5 28 19 33"
                  fill="none"
                  stroke={isActive ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.22)'}
                  strokeWidth="2"
                  strokeLinecap="round"
                />

                {/* Dark Visor */}
                <rect
                  x="19"
                  y="29"
                  width="26"
                  height="16"
                  rx="7.5"
                  fill="#020617"
                  stroke={isActive ? theme.visorActiveStroke : 'rgba(148,163,184,0.25)'}
                  strokeWidth="1"
                />

                {/* Subtle glowing cheek blushes on hover or while speaking */}
                {isActive && (
                  <>
                    <ellipse cx="22.8" cy="39.8" rx="1.7" ry="1" fill={theme.eye} opacity="0.38" />
                    <ellipse cx="41.2" cy="39.8" rx="1.7" ry="1" fill={theme.eye} opacity="0.38" />
                  </>
                )}

                {/* Expressive Eyes & Mouth */}
                {isSpeaking ? (
                  <>
                    <path d="M23.5 36.2 Q26.5 32.5 29.5 36.2" fill="none" stroke={theme.eye} strokeWidth="2.3" strokeLinecap="round" />
                    <path d="M34.5 36.2 Q37.5 32.5 40.5 36.2" fill="none" stroke={theme.eye} strokeWidth="2.3" strokeLinecap="round" />
                    <ellipse
                      cx="32"
                      cy="41.3"
                      rx="2.6"
                      ry="1.7"
                      fill={theme.eye}
                      className={prefersReducedMotion ? undefined : 'naia-speak-mouth'}
                      style={{ transformOrigin: '32px 41.3px' }}
                    />
                  </>
                ) : isOpen && (emotion === 'neutral' || emotion === 'happy') ? (
                  <>
                    {/* Playful wink & cheerful smile on hover */}
                    <path d="M23.5 36.5 Q26.5 32.3 29.5 36.5" fill="none" stroke={theme.eye} strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M34.5 35.8 Q37.5 33 40.5 36.2" fill="none" stroke={theme.eye} strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M28 40.3 Q32 43.5 36 40.3" fill="none" stroke={theme.eye} strokeWidth="1.9" strokeLinecap="round" />
                  </>
                ) : emotion === 'happy' ? (
                  <>
                    <path d="M23.5 36.5 Q26.5 32.5 29.5 36.5" fill="none" stroke={theme.eye} strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M34.5 36.5 Q37.5 32.5 40.5 36.5" fill="none" stroke={theme.eye} strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M28.5 40.5 Q32 43.2 35.5 40.5" fill="none" stroke={theme.eye} strokeWidth="1.8" strokeLinecap="round" />
                  </>
                ) : emotion === 'alert' ? (
                  <>
                    {/* Sourcils inquiets remontés au centre */}
                    <path d="M22.5 34.8 Q25.8 33.0 29.2 33.4" fill="none" stroke={theme.eye} strokeWidth="1.7" strokeLinecap="round" />
                    <path d="M41.5 34.8 Q38.2 33.0 34.8 33.4" fill="none" stroke={theme.eye} strokeWidth="1.7" strokeLinecap="round" />
                    <ellipse cx="26.5" cy="37.4" rx="2.1" ry={isOpen ? 2.5 : 2.25} fill={theme.eye} />
                    <circle cx="27.3" cy="36.6" r="0.6" fill="#ffffff" opacity="0.85" />
                    <ellipse cx="37.5" cy="37.4" rx="2.1" ry={isOpen ? 2.5 : 2.25} fill={theme.eye} />
                    <circle cx="38.3" cy="36.6" r="0.6" fill="#ffffff" opacity="0.85" />
                    <path d="M29.2 42.1 Q32 40.3 34.8 42.1" fill="none" stroke={theme.eye} strokeWidth="1.6" strokeLinecap="round" opacity="0.88" />
                  </>
                ) : emotion === 'sad' ? (
                  <>
                    {/* Sourcils tombants doux + grands yeux abaissés + petite larme */}
                    <path d="M22.2 35.6 Q25.5 34.2 28.8 32.8" fill="none" stroke={theme.eye} strokeWidth="1.65" strokeLinecap="round" />
                    <path d="M41.8 35.6 Q38.5 34.2 35.2 32.8" fill="none" stroke={theme.eye} strokeWidth="1.65" strokeLinecap="round" />
                    <ellipse cx="26.5" cy="38.1" rx="2.15" ry="2.4" fill={theme.eye} />
                    <circle cx="27.3" cy="37.2" r="0.7" fill="#ffffff" opacity="0.9" />
                    <ellipse cx="37.5" cy="38.1" rx="2.15" ry="2.4" fill={theme.eye} />
                    <circle cx="38.3" cy="37.2" r="0.7" fill="#ffffff" opacity="0.9" />
                    <circle cx="23.5" cy="40.6" r="0.95" fill="#7dd3fc" opacity="0.85" />
                    <path d="M28.8 42.5 Q32 40.1 35.2 42.5" fill="none" stroke={theme.eye} strokeWidth="1.6" strokeLinecap="round" opacity="0.88" />
                  </>
                ) : emotion === 'thinking' ? (
                  <>
                    <circle cx="26.5" cy="36.5" r="2.4" fill={theme.eye} />
                    <ellipse cx="37.5" cy="35.5" rx="2.4" ry={isOpen ? '2.1' : '1.6'} fill={theme.eye} />
                    <circle cx="34.5" cy="41.5" r="1.2" fill={theme.eye} opacity="0.85" />
                  </>
                ) : (
                  <>
                    <ellipse
                      cx="26.5"
                      cy="36.5"
                      rx="2.3"
                      ry="2.8"
                      fill={theme.eye}
                      className={prefersReducedMotion ? undefined : 'naia-eye-blink'}
                      style={{ transformOrigin: '26.5px 36.5px' }}
                    />
                    <ellipse
                      cx="37.5"
                      cy="36.5"
                      rx="2.3"
                      ry="2.8"
                      fill={theme.eye}
                      className={prefersReducedMotion ? undefined : 'naia-eye-blink'}
                      style={{ transformOrigin: '37.5px 36.5px' }}
                    />
                    <path d="M29 41 Q32 42.6 35 41" fill="none" stroke={theme.eye} strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
                  </>
                )}
              </svg>
            </div>
          </motion.div>
        </div>
      </button>

      {typeof document !== 'undefined' &&
        !disableTooltip &&
        createPortal(
          <AnimatePresence>
            {isTooltipOpen && (
              <motion.div
                ref={tooltipRef}
                role="tooltip"
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                style={{
                  position: 'fixed',
                  top: tooltipPos.placeBelow ? tooltipPos.top + 12 : tooltipPos.top - 12,
                  left: tooltipPos.left,
                  zIndex: 999999,
                  pointerEvents: isPinned ? 'auto' : 'none',
                }}
                initial={{
                  opacity: 0,
                  y: tooltipPos.placeBelow ? '-6px' : 'calc(-100% + 6px)',
                  x: '-50%',
                  scale: 0.95,
                }}
                animate={{
                  opacity: 1,
                  y: tooltipPos.placeBelow ? '0%' : '-100%',
                  x: '-50%',
                  scale: 1,
                  transition: { duration: 0.18, ease: EASE_OUT_EXPO },
                }}
                exit={{
                  opacity: 0,
                  y: tooltipPos.placeBelow ? '-4px' : 'calc(-100% + 4px)',
                  x: '-50%',
                  scale: 0.96,
                  transition: { duration: 0.12, ease: EASE_IN_OUT },
                }}
                className={`w-64 p-3 bg-[#0e121a]/88 bd-chassis border ${theme.tooltipBorder} rounded-xl text-left font-sans normal-case tracking-normal transition-colors duration-300`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className={`font-mono text-xs font-black uppercase tracking-[0.18em] transition-colors duration-300 ${theme.tag}`}>
                    NAÏA
                  </span>
                  <span
                    className={`inline-flex items-center text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border shrink-0 ${theme.badge}`}
                  >
                    {theme.statusLabel}
                  </span>
                </div>
                <p className="text-xs text-slate-200/90 leading-snug font-normal">
                  {statusNote ?? theme.statusNote}
                </p>

                {onToggleSpeech && (
                  <div className={`mt-2 pt-1.5 border-t border-white/[0.08] flex items-center gap-1.5 text-[11px] font-medium ${isMuted ? 'text-slate-400' : theme.tag}`}>
                    {isMuted ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>Son coupé : activez le son dans la barre du haut pour écouter NAÏA</span>
                      </>
                    ) : isSpeaking ? (
                      <>
                        <Square className="w-2.5 h-2.5 fill-current shrink-0" />
                        <span>Lecture en cours · Cliquez pour arrêter</span>
                      </>
                    ) : (
                      <>
                        <AudioLines className="w-3.5 h-3.5 shrink-0" />
                        <span>Cliquez sur NAÏA pour écouter</span>
                      </>
                    )}
                  </div>
                )}

                {tooltipPos.placeBelow ? (
                  <>
                    <span
                      className="absolute bottom-full border-[7px] border-transparent border-b-slate-700/80 -translate-x-1/2"
                      style={{ left: `${tooltipPos.arrowLeft}px` }}
                    />
                    <span
                      className="absolute bottom-[calc(100%-1px)] border-[7px] border-transparent border-b-slate-900 -translate-x-1/2"
                      style={{ left: `${tooltipPos.arrowLeft}px` }}
                    />
                  </>
                ) : (
                  <>
                    <span
                      className="absolute top-full border-[7px] border-transparent border-t-slate-700/80 -translate-x-1/2"
                      style={{ left: `${tooltipPos.arrowLeft}px` }}
                    />
                    <span
                      className="absolute top-[calc(100%-1px)] border-[7px] border-transparent border-t-slate-900 -translate-x-1/2"
                      style={{ left: `${tooltipPos.arrowLeft}px` }}
                    />
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
