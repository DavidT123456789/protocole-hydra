import React, { useState, useEffect, useMemo, useId, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Lightbulb, Target, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { soundManager } from '../utils/soundManager';
import { getLevelHint } from '../constants';
import { useNaiaHints, useStationNaiaDock } from './NaiaContext';
import HydraLog, { type HydraLogData } from './HydraLog';
import { EASE_OUT_EXPO } from '../utils/motion';
import { getNaiaEmotionTheme, type NaiaEmotion } from '../utils/naiaTheme';
import { useNaiaSpeech } from '../utils/useNaiaSpeech';
import { NaiaAvatar } from './NaiaAvatar';
import SpeechListenButton, { getSpeechToneForEmotion } from './SpeechListenButton';
import TypewriterNode from './TypewriterNode';

export { NaiaAvatar } from './NaiaAvatar';
export type { NaiaEmotion } from '../utils/naiaTheme';

function extractNodeText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join('');
  if (React.isValidElement<{ children?: React.ReactNode; term?: string }>(node)) {
    if (node.props?.children) return extractNodeText(node.props.children);
    if (typeof node.props?.term === 'string') return node.props.term;
  }
  return '';
}

function extractChipsText(node: React.ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node).trim();
  if (Array.isArray(node)) {
    return node.map(extractChipsText).filter(Boolean).join(', ');
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    if (node.type === React.Fragment) {
      return extractChipsText(node.props.children);
    }
    return extractNodeText(node).replace(/\s+/g, ' ').trim();
  }
  return '';
}

interface NaiaDialogueProps {
  message: React.ReactNode;
  emotion?: NaiaEmotion;
  objective?: React.ReactNode;
  objectiveChips?: React.ReactNode;
  hydra?: HydraLogData | null;
  reaction?: { message: React.ReactNode; emotion?: NaiaEmotion } | null;
  successFeedback?: { title?: React.ReactNode; message: React.ReactNode } | null;
  /** @deprecated Conservé pour compatibilité ; la correction reste consultable sans bouton de fermeture destructif. */
  onDismissReaction?: () => void;
  hideHintButton?: boolean;
  hintStep?: number;
  typingDelayMs?: number;
  variant?: 'default' | 'deck' | 'minimal';
  deckEntryDelaySec?: number;
  disableEntryMotion?: boolean;
  deckActionSlot?: React.ReactNode;
  deckFooterSlot?: React.ReactNode;
  avatarStatusNote?: string;
}

export default function NaiaDialogue({
  message,
  emotion = 'neutral',
  objective,
  objectiveChips,
  hydra,
  reaction,
  successFeedback = null,
  hideHintButton = false,
  hintStep,
  typingDelayMs = 0,
  variant = 'default',
  deckEntryDelaySec = 0,
  disableEntryMotion = false,
  deckActionSlot,
  deckFooterSlot,
  avatarStatusNote,
}: NaiaDialogueProps) {
  const hintCtx = useNaiaHints();
  const stationDock = useStationNaiaDock();
  const isStationDocked = variant === 'minimal' && Boolean(stationDock);
  const isStationLocked = Boolean(isStationDocked && stationDock?.isLocked);
  const rootRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const contentKey = useMemo(() => extractNodeText(message), [message]);
  const successKey = useMemo(
    () => (successFeedback ? extractNodeText(successFeedback.message) : ''),
    [successFeedback]
  );
  const successTitleText = useMemo(
    () => (successFeedback?.title ? extractNodeText(successFeedback.title) : ''),
    [successFeedback?.title]
  );
  const objectiveText = useMemo(() => {
    const obj = objective ? extractNodeText(objective).replace(/\s+/g, ' ').trim() : '';
    const chips = objectiveChips ? extractChipsText(objectiveChips) : '';
    if (obj && chips) {
      return /[:.!?]$/.test(obj) ? `${obj} ${chips}` : `${obj} · ${chips}`;
    }
    return obj || chips;
  }, [objective, objectiveChips]);
  const effectiveObjectiveText = objectiveText || hintCtx?.objectiveText || '';
  const isAudioMuted = hintCtx?.isMuted ?? soundManager.isMuted;
  const incomingReactionKey = useMemo(
    () => (reaction ? extractNodeText(reaction.message) : ''),
    [reaction]
  );
  const reactionRef = useRef(reaction);
  reactionRef.current = reaction;

  const tabPillId = useId();
  const { speechAvailable, isSpeaking, stopSpeech, toggleSpeech } = useNaiaSpeech(isAudioMuted);
  const [preferBriefing, setPreferBriefing] = useState(false);
  const [rememberedReaction, setRememberedReaction] = useState<{
    message: React.ReactNode;
    emotion?: NaiaEmotion;
  } | null>(null);
  const [hasReadHint, setHasReadHint] = useState(false);

  const [skipRequested, setSkipRequested] = useState(() => Boolean(prefersReducedMotion));
  const [isTyping, setIsTyping] = useState(() => !prefersReducedMotion);

  const setIsHintOpen = hintCtx?.setIsHintOpen;

  // Mémorise la dernière correction de l'étape en cours pour éviter que la barre d'onglets
  // ne disparaisse pendant que l'élève ajuste ses commandes, jusqu'au succès ou changement d'étape.
  const effectiveReaction = reaction ?? (emotion === 'happy' ? null : rememberedReaction);
  const reactionKey = useMemo(
    () => (effectiveReaction ? extractNodeText(effectiveReaction.message) : ''),
    [effectiveReaction]
  );

  const levelHint = hintCtx ? getLevelHint(hintCtx.level, hintStep) : null;
  // L'indice de NAÏA ne se débloque qu'après une réponse erronée sur l'étape en cours.
  const canShowHintControl = Boolean(
    hintCtx && levelHint && !hideHintButton && emotion !== 'happy' && effectiveReaction && !successFeedback
  );
  const isHintOpen = Boolean(hintCtx?.isHintOpen && canShowHintControl);
  const showUnreadHintCue = canShowHintControl && !hasReadHint && !isHintOpen;

  const activeChannel: 'success' | 'hint' | 'reaction' | 'briefing' = successFeedback
    ? 'success'
    : isHintOpen
    ? 'hint'
    : effectiveReaction && !preferBriefing
    ? 'reaction'
    : 'briefing';

  const effectiveEmotion: NaiaEmotion =
    activeChannel === 'success'
      ? 'happy'
      : activeChannel === 'reaction'
      ? effectiveReaction?.emotion ?? 'alert'
      : emotion === 'happy'
      ? 'happy'
      : activeChannel === 'hint'
      ? 'thinking'
      : emotion;

  useEffect(() => {
    setRememberedReaction(null);
    setHasReadHint(false);
    setPreferBriefing(false);
    setIsHintOpen?.(false);
  }, [hintCtx?.level, hintStep, setIsHintOpen]);

  useEffect(() => {
    stopSpeech();
    return () => stopSpeech();
  }, [activeChannel, contentKey, reactionKey, successKey, levelHint, isStationLocked, stopSpeech]);

  const handleToggleSpeech = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();

    let blocks: string[] = [];
    if (activeChannel === 'success' && successKey) {
      blocks = [successTitleText, successKey].filter(Boolean);
    } else if (activeChannel === 'reaction' && reactionKey) {
      blocks = [reactionKey];
    } else if (activeChannel === 'hint' && levelHint) {
      blocks = [`Indice : ${levelHint}`];
    } else {
      blocks = [
        contentKey,
        effectiveObjectiveText ? `Objectif : ${effectiveObjectiveText}` : '',
      ].filter(Boolean);
    }

    toggleSpeech({
      blocks,
      emotion: effectiveEmotion,
      onBeforeSpeak: () => {
        setSkipRequested(true);
        setIsTyping(false);
      },
    });
  };

  // When a new reaction arrives, NAÏA immediately switches to Correction and scrolls into view if needed
  useEffect(() => {
    if (!incomingReactionKey) return;
    if (reactionRef.current) {
      setRememberedReaction(reactionRef.current);
    }
    setPreferBriefing(false);
    setIsHintOpen?.(false);
    setSkipRequested(true);
    setIsTyping(false);

    if (isStationDocked) return;

    const rafId = requestAnimationFrame(() => {
      const el = rootRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const headerBottom = document.querySelector('header')?.getBoundingClientRect().bottom ?? 64;
      if (rect.top < headerBottom || rect.bottom > window.innerHeight) {
        const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
        el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'nearest' });
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [incomingReactionKey, isStationDocked, setIsHintOpen]);

  // Stop typewriter when switching to Hint channel
  useEffect(() => {
    if (isHintOpen) {
      setHasReadHint(true);
      setSkipRequested(true);
      setIsTyping(false);
    }
  }, [isHintOpen]);

  // Reset typewriter when a new phase/step dialogue arrives or when a locked station unlocks
  useEffect(() => {
    if (isStationLocked) return;
    setPreferBriefing(false);
    setSkipRequested(Boolean(prefersReducedMotion));
    setIsTyping(!prefersReducedMotion);
  }, [contentKey, isStationLocked, prefersReducedMotion]);

  useEffect(() => {
    if (emotion === 'happy') {
      setRememberedReaction(null);
      setHasReadHint(false);
      setIsHintOpen?.(false);
      setPreferBriefing(false);
    }
  }, [emotion, setIsHintOpen]);

  const handleTypingStateChange = useCallback((typing: boolean) => {
    setIsTyping(typing);
    if (!typing) {
      setSkipRequested(true);
    }
  }, []);

  const handleSelectBriefing = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsHintOpen?.(false);
    setPreferBriefing(true);
  };

  const handleSelectReaction = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsHintOpen?.(false);
    setPreferBriefing(false);
  };

  const handleSelectHint = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!hintCtx) return;
    setHasReadHint(true);
    setSkipRequested(true);
    setIsTyping(false);
    hintCtx.setIsHintOpen(true);
  };

  const currentTheme = getNaiaEmotionTheme(effectiveEmotion);
  const showBriefingTab = variant !== 'minimal' || isStationDocked;
  const hasSegmentedControl =
    Boolean(effectiveReaction) &&
    activeChannel !== 'success' &&
    (showBriefingTab || Boolean(canShowHintControl && hintCtx));

  const speakerLabel = hasSegmentedControl
    ? 'NAÏA'
    : activeChannel === 'reaction'
    ? 'NAÏA · Diagnostic'
    : activeChannel === 'hint'
    ? 'NAÏA · Indice'
    : activeChannel === 'success' && Boolean(successFeedback?.title)
    ? 'NAÏA'
    : emotion === 'happy' || activeChannel === 'success'
    ? objective || activeChannel === 'success'
      ? 'NAÏA · Validé'
      : 'NAÏA'
    : emotion === 'alert'
    ? 'NAÏA · Alerte'
    : emotion === 'sad'
    ? 'NAÏA · Inquiète'
    : 'NAÏA';

  const speechMotionKey =
    activeChannel === 'success'
      ? `success-${successKey}`
      : activeChannel === 'reaction'
      ? `reaction-${reactionKey}`
      : activeChannel === 'hint'
      ? `hint-${hintStep ?? 0}`
      : `briefing-${contentKey}`;

  const pillSpring = prefersReducedMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 460, damping: 34 };

  const segmentedControlNode = hasSegmentedControl ? (
    <motion.div
      role="tablist"
      aria-label="Canaux de dialogue de NAÏA"
      initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center p-0.5 rounded-full bg-slate-950/75 border border-white/[0.09] gap-0.5"
    >
      {showBriefingTab && (
        <button
          type="button"
          role="tab"
          aria-selected={activeChannel === 'briefing'}
          onClick={handleSelectBriefing}
          className={`relative px-2.5 py-0.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeChannel === 'briefing'
              ? emotion === 'alert'
                ? 'text-amber-100'
                : 'text-cyan-100'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {activeChannel === 'briefing' && (
            <motion.span
              layoutId={tabPillId}
              transition={pillSpring}
              className={`absolute inset-0 rounded-full border ${
                emotion === 'alert'
                  ? 'bg-amber-400/15 border-amber-400/35'
                  : 'bg-cyan-400/15 border-cyan-400/35'
              }`}
            />
          )}
          <span className="relative z-10">Briefing</span>
        </button>
      )}

      <button
        type="button"
        role="tab"
        aria-selected={activeChannel === 'reaction'}
        onClick={handleSelectReaction}
        className={`relative inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          activeChannel === 'reaction'
            ? 'text-amber-100'
            : 'text-slate-400 hover:text-amber-200'
        }`}
      >
        {activeChannel === 'reaction' && (
          <motion.span
            layoutId={tabPillId}
            transition={pillSpring}
            className="absolute inset-0 rounded-full bg-amber-400/20 border border-amber-400/45"
          />
        )}
        <span className="relative z-10">Diagnostic</span>
      </button>

      {canShowHintControl && hintCtx && (
        <button
          type="button"
          role="tab"
          aria-selected={activeChannel === 'hint'}
          aria-label={
            showUnreadHintCue
              ? 'Afficher le nouvel indice de NAÏA'
              : "Afficher l'indice de NAÏA"
          }
          onClick={handleSelectHint}
          className={`relative inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeChannel === 'hint'
              ? 'text-indigo-100'
              : showUnreadHintCue
              ? 'text-slate-200 hover:text-indigo-200'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {activeChannel === 'hint' && (
            <motion.span
              layoutId={tabPillId}
              transition={pillSpring}
              className="absolute inset-0 rounded-full bg-indigo-400/20 border border-indigo-400/45"
            />
          )}
          <Lightbulb
            className={`relative z-10 w-3 h-3 shrink-0 transition-colors ${
              activeChannel === 'hint'
                ? 'text-indigo-300 fill-indigo-400/20'
                : showUnreadHintCue
                ? 'text-indigo-300 fill-indigo-400/25 drop-shadow-[0_0_3px_rgba(129,140,248,0.45)]'
                : 'text-slate-400'
            }`}
          />
          <span className="relative z-10">Indice</span>
        </button>
      )}
    </motion.div>
  ) : null;

  const speakerHeaderBar = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 font-mono">
        <span
          className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.16em] [word-spacing:-0.3em] transition-colors duration-300 ${currentTheme.tag}`}
        >
          {speakerLabel}
        </span>

        {speechAvailable ? (
          <>
            <span className="text-white/20 text-xs select-none" aria-hidden="true">·</span>
            <SpeechListenButton
              isSpeaking={isSpeaking}
              isMuted={isAudioMuted}
              onToggle={handleToggleSpeech}
              targetLabel="NAÏA"
              tone={getSpeechToneForEmotion(effectiveEmotion)}
            />
          </>
        ) : (
          isSpeaking && (
            <span
              className={`inline-flex items-end gap-[2px] h-2.5 ${currentTheme.tag}`}
              aria-label="Lecture vocale en cours"
            >
              <span
                className="w-[2px] h-full rounded-full bg-current naia-eq-bar"
                style={{ animationDelay: '0s' }}
              />
              <span
                className="w-[2px] h-full rounded-full bg-current naia-eq-bar"
                style={{ animationDelay: '0.18s' }}
              />
              <span
                className="w-[2px] h-full rounded-full bg-current naia-eq-bar"
                style={{ animationDelay: '0.36s' }}
              />
            </span>
          )
        )}
      </div>

      {segmentedControlNode}
    </div>
  );

  const speechBody = (
    <div
      className={`${
        variant === 'minimal'
          ? 'text-xs sm:text-[13px] leading-snug'
          : 'text-[13px] sm:text-sm leading-relaxed'
      } font-normal min-w-0 ${
        hasSegmentedControl && !isStationDocked ? 'sm:min-h-[2.2rem]' : ''
      } ${currentTheme.text}`}
      role={activeChannel === 'reaction' || activeChannel === 'success' ? 'status' : undefined}
      aria-live={activeChannel === 'reaction' || activeChannel === 'success' ? 'polite' : undefined}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={speechMotionKey}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.16, ease: EASE_OUT_EXPO } }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, y: -3, transition: { duration: 0.1 } }}
        >
          {activeChannel === 'success' && successFeedback ? (
            <span>{successFeedback.message}</span>
          ) : activeChannel === 'reaction' && effectiveReaction ? (
            <span>{effectiveReaction.message}</span>
          ) : activeChannel === 'hint' && levelHint && hintCtx ? (
            <span>{levelHint}</span>
          ) : (
            <TypewriterNode
              content={message}
              contentKey={contentKey}
              skipRequested={skipRequested}
              typingDelayMs={typingDelayMs}
              onTypingStateChange={handleTypingStateChange}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );

  if (variant === 'deck') {
    const animateDeckSiblings = !disableEntryMotion && !prefersReducedMotion;
    const siblingInitial = animateDeckSiblings ? { opacity: 0, y: 16 } : false;
    const siblingAnimate = { opacity: 1, y: 0 };
    const siblingTransition = {
      duration: animateDeckSiblings ? 0.46 : 0,
      delay: animateDeckSiblings ? deckEntryDelaySec : 0,
      ease: EASE_OUT_EXPO,
    };

    return (
      <div ref={rootRef} className="w-full font-sans scroll-mt-20">
        <div className="relative flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
          {/* Free-floating NAÏA outside her dialogue chassis */}
          <motion.div
            initial={siblingInitial}
            animate={siblingAnimate}
            transition={siblingTransition}
            className="shrink-0 self-start sm:self-center pl-2 sm:pl-0 -mb-3 sm:mb-0 relative z-20"
          >
            <motion.div
              key={activeChannel}
              initial={prefersReducedMotion ? false : { scale: 0.94 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
            >
              <NaiaAvatar
                emotion={effectiveEmotion}
                size="xl"
                isSpeaking={isSpeaking}
                isMuted={isAudioMuted}
                tooltipBoundaryRef={rootRef}
                onToggleSpeech={speechAvailable ? handleToggleSpeech : undefined}
                statusNote={activeChannel === 'briefing' ? avatarStatusNote : undefined}
              />
            </motion.div>
          </motion.div>

          <div className="flex-1 min-w-0">
            {/* Plain outer shell (no opacity/transform/overflow-hidden) so backdrop-filter never sits inside a Backdrop Root */}
            <div className="relative rounded-2xl">
              {/* Dedicated frosted glass surface animating its own opacity so backdrop-filter blurs from Frame 1 */}
              <motion.div
                aria-hidden="true"
                initial={siblingInitial}
                animate={siblingAnimate}
                transition={siblingTransition}
                className={`pointer-events-none absolute inset-0 rounded-2xl border ${currentTheme.deckBorder} shadow-[0_24px_60px_rgba(0,0,0,0.65)] bg-[#0c1018]/78 bd-chassis-surface overflow-hidden transition-colors duration-300`}
              >
                {/* Top specular hairline */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent ${currentTheme.deckTopLine} to-transparent`}
                />

                {/* Subtle emotion-matched atmospheric sheen */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 ${currentTheme.deckSheen}`}
                />
              </motion.div>

              <motion.div
                initial={siblingInitial}
                animate={siblingAnimate}
                transition={siblingTransition}
                className="relative z-10"
              >
                <div className="flex flex-col lg:flex-row lg:items-stretch">
                  {/* Left Dialogue Pane */}
                  <div
                    onClick={() => {
                      if (activeChannel === 'briefing' && isTyping) {
                        setSkipRequested(true);
                        setIsTyping(false);
                      }
                    }}
                    className={`flex-1 min-w-0 flex flex-col gap-1.5 px-4 py-3.5 sm:px-5 sm:py-4 ${
                      activeChannel === 'briefing' && isTyping ? 'cursor-pointer' : ''
                    }`}
                  >
                    {speakerHeaderBar}
                    {speechBody}
                  </div>

                  {/* Right Integrated Action Zone (Lives / Status + Primary Tactical CTA) */}
                  {deckActionSlot && (
                    <div
                      className={`shrink-0 lg:w-[276px] xl:w-[296px] flex flex-col justify-center gap-2 px-4 py-3 sm:px-5 lg:py-3.5 border-t lg:border-t-0 lg:border-l ${currentTheme.deckDivider} bg-white/[0.015] ${
                        deckFooterSlot ? 'lg:rounded-tr-2xl' : 'rounded-b-2xl lg:rounded-bl-none lg:rounded-r-2xl'
                      }`}
                    >
                      {deckActionSlot}
                    </div>
                  )}
                </div>

                {/* Optional integrated footer strip (e.g. "Le saviez-vous ?" on Actes II & III) */}
                {deckFooterSlot && (
                  <div className="rounded-b-2xl border-t border-white/[0.07] bg-white/[0.02] px-4 py-2.5 sm:px-5">
                    {deckFooterSlot}
                  </div>
                )}
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'minimal') {
    if (isStationDocked) {
      if (isStationLocked || !stationDock?.dockContainer) {
        return null;
      }

      const isLeftDocked = stationDock.dockPlacement === 'left';

      const speakerTitleNode = (
        <div className="flex items-center gap-1.5 font-mono min-w-0">
          {activeChannel === 'success' && successFeedback?.title ? (
            <>
              <CheckCircle2
                className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                aria-hidden="true"
              />
              <span className="text-[10px] font-bold tracking-[0.14em] [word-spacing:-0.3em] text-emerald-300 truncate">
                NAÏA · {successFeedback.title}
              </span>
            </>
          ) : (
            <span
              className={`text-[10px] font-bold uppercase tracking-[0.14em] [word-spacing:-0.3em] transition-colors duration-300 ${currentTheme.tag}`}
            >
              {speakerLabel}
            </span>
          )}

          {isSpeaking && (
            <span
              className={`inline-flex items-end gap-[2px] h-2.5 ml-0.5 ${currentTheme.tag}`}
              aria-label="Lecture vocale en cours"
            >
              <span
                className="w-[2px] h-full rounded-full bg-current naia-eq-bar"
                style={{ animationDelay: '0s' }}
              />
              <span
                className="w-[2px] h-full rounded-full bg-current naia-eq-bar"
                style={{ animationDelay: '0.18s' }}
              />
              <span
                className="w-[2px] h-full rounded-full bg-current naia-eq-bar"
                style={{ animationDelay: '0.36s' }}
              />
            </span>
          )}
        </div>
      );

      const audioToggleBtn = speechAvailable ? (
        <SpeechListenButton
          compact
          isSpeaking={isSpeaking}
          isMuted={isAudioMuted}
          onToggle={handleToggleSpeech}
          targetLabel="NAÏA"
          tone={getSpeechToneForEmotion(effectiveEmotion)}
        />
      ) : null;

      const dockedCompanion = isLeftDocked ? (
        <div ref={rootRef} className="w-full font-sans">
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.14 } }}
            transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
            onClick={() => {
              if (activeChannel === 'briefing' && isTyping) {
                setSkipRequested(true);
                setIsTyping(false);
              }
            }}
            className={`grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-1 lg:gap-x-3 lg:gap-y-2.5 items-start rounded-xl lg:rounded-2xl border transition-colors duration-300 px-3 py-2 sm:px-3.5 sm:py-2.5 lg:p-3.5 ${currentTheme.dockedSurface} ${
              activeChannel === 'briefing' && isTyping ? 'cursor-pointer' : ''
            }`}
          >
            <motion.div
              key={activeChannel}
              initial={prefersReducedMotion ? false : { scale: 0.94 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
              className="row-span-2 lg:row-span-1 shrink-0 pt-0.5 lg:pt-0"
            >
              <NaiaAvatar
                emotion={effectiveEmotion}
                size="md"
                isSpeaking={isSpeaking}
                isMuted={isAudioMuted}
                tooltipBoundaryRef={rootRef}
                onToggleSpeech={speechAvailable ? handleToggleSpeech : undefined}
                statusNote={activeChannel === 'briefing' ? avatarStatusNote : undefined}
              />
            </motion.div>

            <div className="col-start-2 flex items-center justify-between gap-1.5 min-w-0 self-center">
              <div className="lg:hidden min-w-0">{speakerTitleNode}</div>
              <div className="hidden lg:flex items-center gap-1.5 font-mono min-w-0">
                <span
                  className={`text-[10px] font-bold uppercase tracking-[0.14em] [word-spacing:-0.3em] transition-colors duration-300 ${currentTheme.tag}`}
                >
                  {speakerLabel}
                </span>
                {isSpeaking && (
                  <span
                    className={`inline-flex items-end gap-[2px] h-2.5 ml-0.5 ${currentTheme.tag}`}
                    aria-label="Lecture vocale en cours"
                  >
                    <span
                      className="w-[2px] h-full rounded-full bg-current naia-eq-bar"
                      style={{ animationDelay: '0s' }}
                    />
                    <span
                      className="w-[2px] h-full rounded-full bg-current naia-eq-bar"
                      style={{ animationDelay: '0.18s' }}
                    />
                    <span
                      className="w-[2px] h-full rounded-full bg-current naia-eq-bar"
                      style={{ animationDelay: '0.36s' }}
                    />
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <div className="lg:hidden">{segmentedControlNode}</div>
                {audioToggleBtn}
              </div>
            </div>

            <div className="col-start-2 lg:col-start-1 lg:col-span-2 min-w-0 lg:border-t lg:border-white/[0.08] lg:pt-2.5 space-y-1.5">
              {hasSegmentedControl && (
                <div className="hidden lg:flex flex-wrap items-center">{segmentedControlNode}</div>
              )}
              {activeChannel === 'success' && successFeedback?.title && (
                <div className="hidden lg:flex items-center gap-1.5 font-mono">
                  <CheckCircle2
                    className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-[10px] font-bold tracking-[0.12em] [word-spacing:-0.25em] text-emerald-300 leading-tight">
                    {successFeedback.title}
                  </span>
                </div>
              )}
              <div className="text-xs sm:text-[13px] leading-snug lg:leading-relaxed">
                {speechBody}
              </div>
            </div>
          </motion.div>
        </div>
      ) : (
        <div ref={rootRef} className="w-full font-sans">
          <div className="flex items-center sm:items-start gap-2.5 sm:gap-3 w-full">
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.14 } }}
              transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
              className="shrink-0 pt-0.5"
            >
              <motion.div
                key={activeChannel}
                initial={prefersReducedMotion ? false : { scale: 0.94 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
              >
                <NaiaAvatar
                  emotion={effectiveEmotion}
                  size="md"
                  isSpeaking={isSpeaking}
                  isMuted={isAudioMuted}
                  tooltipBoundaryRef={rootRef}
                  onToggleSpeech={speechAvailable ? handleToggleSpeech : undefined}
                  statusNote={activeChannel === 'briefing' ? avatarStatusNote : undefined}
                />
              </motion.div>
            </motion.div>

            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.14 } }}
              transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
              onClick={() => {
                if (activeChannel === 'briefing' && isTyping) {
                  setSkipRequested(true);
                  setIsTyping(false);
                }
              }}
              className={`flex-1 min-w-0 relative rounded-xl rounded-tl-sm border transition-colors duration-300 px-3 py-2 sm:px-4 sm:py-2.5 ${currentTheme.dockedSurface} ${
                activeChannel === 'briefing' && isTyping ? 'cursor-pointer' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-0.5">
                {speakerTitleNode}

                <div className="flex items-center gap-1.5 shrink-0">
                  {segmentedControlNode}
                  {audioToggleBtn}
                </div>
              </div>

              <div className="text-xs sm:text-[13px] leading-snug">
                {speechBody}
              </div>
            </motion.div>
          </div>
        </div>
      );

      return createPortal(dockedCompanion, stationDock.dockContainer);
    }

    const isHighlightedChannel =
      activeChannel === 'reaction' || activeChannel === 'hint' || activeChannel === 'success';
    return (
      <div ref={rootRef} className="w-full font-sans">
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
          onClick={() => {
            if (activeChannel === 'briefing' && isTyping) {
              setSkipRequested(true);
              setIsTyping(false);
            }
          }}
          className={`flex items-center gap-2.5 sm:gap-3 rounded-xl transition-colors duration-300 ${
            isHighlightedChannel
              ? `px-2.5 py-1.5 border ${currentTheme.bubbleSurface}`
              : 'px-1 py-0'
          } ${activeChannel === 'briefing' && isTyping ? 'cursor-pointer' : ''}`}
        >
          <NaiaAvatar
            emotion={effectiveEmotion}
            size="sm"
            isSpeaking={isSpeaking}
            isMuted={isAudioMuted}
            tooltipBoundaryRef={rootRef}
            onToggleSpeech={speechAvailable ? handleToggleSpeech : undefined}
            statusNote={activeChannel === 'briefing' ? avatarStatusNote : undefined}
          />
          <div className="flex-1 min-w-0 flex flex-col gap-0.5">
            {hasSegmentedControl && speakerHeaderBar}
            {activeChannel === 'success' && successFeedback?.title && (
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-[0.14em] [word-spacing:-0.3em] text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>{successFeedback.title}</span>
              </div>
            )}
            <div className="text-xs sm:text-[13px] leading-snug">
              {speechBody}
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="w-full font-sans scroll-mt-20">
      <div className="flex items-start gap-2.5 sm:gap-3.5">
        {/* Expressive NAÏA Avatar positioned cleanly beside her speech bubble */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
          className="shrink-0 pt-1"
        >
          <motion.div
            key={activeChannel}
            initial={prefersReducedMotion ? false : { scale: 0.94 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
          >
            <NaiaAvatar
              emotion={effectiveEmotion}
              size="md"
              isSpeaking={isSpeaking}
              isMuted={isAudioMuted}
              onToggleSpeech={speechAvailable ? handleToggleSpeech : undefined}
              statusNote={activeChannel === 'briefing' ? avatarStatusNote : undefined}
            />
          </motion.div>
        </motion.div>

        {/* Conversational Companion Speech Bubble */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
          className={`flex-1 min-w-0 relative rounded-xl rounded-tl-sm border overflow-hidden transition-colors duration-300 ${currentTheme.bubbleSurface}`}
        >
          {hydra && (
            <HydraLog
              integrated
              status={hydra.status}
              label={hydra.label}
              message={hydra.message}
            />
          )}

          {/* Single-Tier Living Speech Row */}
          <div
            onClick={() => {
              if (activeChannel === 'briefing' && isTyping) {
                setSkipRequested(true);
                setIsTyping(false);
              }
            }}
            className={`px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col gap-1.5 ${
              activeChannel === 'briefing' && isTyping ? 'cursor-pointer' : ''
            }`}
          >
            {speakerHeaderBar}
            {speechBody}
          </div>

          {/* Legacy Objective Strip (only rendered if a caller still passes objective directly to NaiaDialogue) */}
          {objective && (
            <div className="px-3.5 py-2 sm:px-4 bg-white/[0.025] border-t border-white/[0.06] flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
              <div className="flex items-start gap-2 min-w-0 text-xs sm:text-[13px] text-slate-100 font-medium leading-snug">
                <Target className="w-3.5 h-3.5 text-cyan-400/90 shrink-0 mt-0.5" />
                <span>{objective}</span>
              </div>
              {objectiveChips && (
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {objectiveChips}
                </div>
              )}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
