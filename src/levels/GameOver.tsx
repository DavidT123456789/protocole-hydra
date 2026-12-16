import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  RotateCcw,
  HeartCrack,
  Heart,
  Home,
  Layers,
  Star,
  Zap,
  Clock,
  AlertTriangle,
  BookOpen,
} from 'lucide-react';
import {
  LEVEL_NAMES,
  TOTAL_PLAYABLE_LEVELS,
  formatMissionClock,
  LOCKOUT_RESTORE_LIVES,
  getActForLevel,
  formatActRoman,
  type ActCheckpoint,
} from '../constants';
import ActionButton from '../components/ActionButton';
import { EASE_OUT_EXPO, EASE_IN_OUT } from '../utils/motion';

interface GameOverProps {
  onRetry: (name: string) => void;
  onResumeLevel?: () => void;
  onResumeAct?: () => void;
  onGoHome: () => void;
  nickname: string;
  level: number;
  score: number;
  elapsedSeconds: number;
  secondChanceUsed?: boolean;
  actCheckpoint?: ActCheckpoint | null;
  key?: string;
}

type PendingDestructiveAction = 'retry' | 'home' | null;

export default function GameOver({
  onRetry,
  onResumeLevel,
  onResumeAct,
  onGoHome,
  nickname,
  level,
  score,
  elapsedSeconds,
  secondChanceUsed = false,
  actCheckpoint = null,
}: GameOverProps) {
  const [pendingAction, setPendingAction] = useState<PendingDestructiveAction>(null);

  const rawName = nickname.trim();
  const isAnonymous = !rawName || rawName.toLowerCase() === 'agent anonyme';
  const displayAgent = isAnonymous
    ? 'Agent'
    : /^agent\b/i.test(rawName)
    ? rawName
    : `Agent ${rawName}`;
  const levelName = LEVEL_NAMES[level] || `Mission ${level}`;
  const canUseSecondChance = !secondChanceUsed && Boolean(onResumeLevel);
  const canResumeAct =
    !canUseSecondChance &&
    Boolean(onResumeAct) &&
    Boolean(actCheckpoint) &&
    (actCheckpoint?.actId ?? 1) > 1;
  const checkpointAct = canResumeAct && actCheckpoint ? getActForLevel(actCheckpoint.level) : undefined;
  const hasResumeOption = canUseSecondChance || canResumeAct;

  const confirmPendingAction = () => {
    if (pendingAction === 'retry') {
      onRetry(nickname);
    } else if (pendingAction === 'home') {
      onGoHome();
    }
    setPendingAction(null);
  };

  const renderSecondaryLinks = () => (
    <div className="min-h-[44px] flex items-center justify-center pt-1">
      <AnimatePresence mode="wait" initial={false}>
        {pendingAction ? (
          <motion.div
            key="confirm"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.16, ease: EASE_OUT_EXPO } }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.12, ease: EASE_IN_OUT } }}
            className="w-full flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs sm:text-sm"
            role="alert"
          >
            <span className="text-slate-300">
              {pendingAction === 'retry'
                ? `Recommencer au niveau 1 et perdre le niveau ${level} ?`
                : 'Quitter la mission en cours ?'}
            </span>
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={confirmPendingAction}
                className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-900/85 hover:bg-red-800/90 text-rose-50 border border-rose-400/30 hover:border-rose-300/45 transition-colors whitespace-nowrap"
              >
                Confirmer
              </button>
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors whitespace-nowrap"
              >
                Annuler
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="links"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.16, ease: EASE_OUT_EXPO } }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.12, ease: EASE_IN_OUT } }}
            className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1"
          >
            <button
              type="button"
              onClick={() => (hasResumeOption ? setPendingAction('retry') : onRetry(nickname))}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-400 hover:text-red-300 hover:bg-red-500/10 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>Recommencer (Niv. 1)</span>
            </button>
            <span
              className="h-3.5 w-px bg-white/15 hidden sm:block shrink-0"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={() => (hasResumeOption ? setPendingAction('home') : onGoHome())}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5 shrink-0" />
              <span>Retour à l&apos;accueil</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.24, ease: EASE_OUT_EXPO } }}
      exit={{ opacity: 0, transition: { duration: 0.16, ease: EASE_IN_OUT } }}
      className="w-full"
    >
      {/* Full-Bleed Crisis Game Over Backdrop (moody crimson-slate scrim) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden">
        <img
          src="/chapters/gameover.webp"
          alt=""
          aria-hidden="true"
          decoding="async"
          fetchPriority="high"
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-slate-950/42" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(15,23,42,0.22)_0%,rgba(69,10,10,0.38)_65%,rgba(2,6,23,0.85)_100%)]" />
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-slate-950/85 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/90 to-transparent" />
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{
          opacity: 1,
          scale: 1,
          y: 0,
          transition: { duration: 0.28, ease: EASE_OUT_EXPO },
        }}
        className="relative z-10 overflow-hidden bg-slate-950/85 backdrop-blur-xl border border-red-500/35 p-5 sm:p-8 rounded-2xl max-w-[520px] w-full mx-auto text-center shadow-[inset_0_1px_0_rgba(248,113,113,0.12),0_24px_56px_rgba(0,0,0,0.72)]"
      >
        {/* Subtle atmospheric top accent */}
        <div
          className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-red-400/55 to-transparent"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col items-center">
          {/* Emblem */}
          <div className="mb-4">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-b from-red-500/15 to-red-950/50 border border-red-500/30 flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_24px_rgba(239,68,68,0.18)]">
              <HeartCrack className="w-7 h-7 sm:w-8 sm:h-8 text-red-400" strokeWidth={1.75} />
            </div>
          </div>

          {/* Kicker & Title */}
          <p className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-red-400/85 mb-1.5">
            {canUseSecondChance ? 'Alerte pare-feu HYDRA' : 'Session verrouillée'}
          </p>
          <h1 className="font-mono text-2xl sm:text-[28px] font-bold text-white mb-3 uppercase tracking-[0.06em] [word-spacing:-0.14em] leading-tight text-balance">
            {canUseSecondChance ? (
              <>
                SECONDE <span className="text-red-400">CHANCE</span>
              </>
            ) : (
              <>
                MISSION <span className="text-red-400">INTERROMPUE</span>
              </>
            )}
          </h1>

          {/* Narrative, Conditions & Tip */}
          {canUseSecondChance ? (
            <>
              <p className="text-slate-300 text-sm sm:text-[15px] leading-relaxed max-w-[42ch] mb-5 font-sans text-balance">
                {isAnonymous ? (
                  <>Vous n&apos;avez plus de vies.</>
                ) : (
                  <>
                    <span className="text-white font-semibold">{displayAgent}</span>, vous n&apos;avez plus de vies.
                  </>
                )}{' '}
                NAÏA peut forcer le système{' '}
                <strong className="text-white font-semibold">une seule fois sur toute la mission</strong> pour relancer le niveau {level}.
              </p>

              {/* Optically Centered 3-Column Resume Conditions */}
              <div className="w-full grid grid-cols-3 divide-x divide-white/10 border-y border-white/10 py-3.5 mb-4">
                <div className="px-2 flex flex-col items-center gap-1">
                  <span className="text-[10px] sm:text-[11px] font-sans text-slate-400 leading-tight">
                    Vies restaurées
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs sm:text-[14px] font-semibold text-emerald-300 tabular-nums whitespace-nowrap">
                    <Heart className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{LOCKOUT_RESTORE_LIVES}/3</span>
                  </span>
                </div>

                <div className="px-2 flex flex-col items-center gap-1">
                  <span className="text-[10px] sm:text-[11px] font-sans text-slate-400 leading-tight">
                    Chrono conservé
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs sm:text-[14px] font-semibold text-slate-100 tabular-nums whitespace-nowrap">
                    <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{formatMissionClock(elapsedSeconds)}</span>
                  </span>
                </div>

                <div className="px-2 flex flex-col items-center gap-1">
                  <span className="text-[10px] sm:text-[11px] font-sans text-slate-400 leading-tight">
                    Utilisation
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs sm:text-[14px] font-semibold text-amber-300 whitespace-nowrap">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Joker unique</span>
                  </span>
                </div>
              </div>

              {/* Separated Pedagogical Tip */}
              <p className="inline-flex items-center justify-center gap-2 text-xs sm:text-[13px] text-slate-400 mb-6 max-w-[42ch] leading-snug">
                <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                <span>Notez bien vos réponses dans votre cahier avant de valider.</span>
              </p>
            </>
          ) : (
            <>
              <p className="text-slate-300 text-sm sm:text-[15px] mb-5 font-sans leading-relaxed max-w-[44ch] text-balance">
                {canResumeAct && checkpointAct ? (
                  <>
                    {!isAnonymous && (
                      <>
                        <span className="text-white font-semibold">{displayAgent}</span>,{' '}
                      </>
                    )}
                    {isAnonymous ? 'Vous' : 'vous'} avez épuisé vos vies et votre seconde chance. NAÏA peut restaurer votre point de contrôle au début de l&apos;Acte {formatActRoman(checkpointAct.id)}.
                  </>
                ) : (
                  <>
                    {!isAnonymous && (
                      <>
                        <span className="text-white font-semibold">{displayAgent}</span>,{' '}
                      </>
                    )}
                    {isAnonymous ? 'Vous' : 'vous'} avez épuisé vos vies et votre seconde chance. Relancez la mission pour retenter votre chance.
                  </>
                )}
              </p>

              {/* Clean Hairline Stats Row — Zero Nested Sub-Boxes */}
              <div className="grid grid-cols-2 divide-x divide-white/10 border-y border-white/10 py-3.5 w-full mb-4">
                <div className="px-3 flex flex-col items-center gap-1">
                  <span className="text-[10px] sm:text-[11px] font-sans text-slate-400 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    Niveau atteint
                  </span>
                  <span className="font-mono font-bold text-white text-lg sm:text-xl tabular-nums leading-tight">
                    {level}
                    <span className="text-slate-500 text-sm font-semibold">/{TOTAL_PLAYABLE_LEVELS}</span>
                  </span>
                  <span className="text-xs text-slate-400 truncate max-w-full">{levelName}</span>
                </div>

                <div className="px-3 flex flex-col items-center gap-1">
                  <span className="text-[10px] sm:text-[11px] font-sans text-slate-400 flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    Score cumulé
                  </span>
                  <span className="font-mono font-bold text-amber-300 text-lg sm:text-xl tabular-nums leading-tight">
                    {score}
                    <span className="ml-1 text-sm font-semibold text-amber-300/80">pts</span>
                  </span>
                  <span className="text-xs text-slate-400 truncate max-w-full">{displayAgent}</span>
                </div>
              </div>

              {canResumeAct && actCheckpoint && checkpointAct && (
                <div className="w-full grid grid-cols-3 divide-x divide-white/10 border-b border-white/10 pb-3.5 mb-4">
                  <div className="px-2 flex flex-col items-center gap-1">
                    <span className="text-[10px] sm:text-[11px] font-sans text-slate-400 leading-tight">
                      Vies restaurées
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs sm:text-[14px] font-semibold text-emerald-300 tabular-nums whitespace-nowrap">
                      <Heart className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>3/3</span>
                    </span>
                  </div>

                  <div className="px-2 flex flex-col items-center gap-1">
                    <span className="text-[10px] sm:text-[11px] font-sans text-slate-400 leading-tight">
                      Chrono conservé
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs sm:text-[14px] font-semibold text-slate-100 tabular-nums whitespace-nowrap">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{formatMissionClock(actCheckpoint.elapsedSeconds)}</span>
                    </span>
                  </div>

                  <div className="px-2 flex flex-col items-center gap-1">
                    <span className="text-[10px] sm:text-[11px] font-sans text-slate-400 leading-tight">
                      Score conservé
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs sm:text-[14px] font-semibold text-amber-300 tabular-nums whitespace-nowrap">
                      <Star className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>{actCheckpoint.score} pts</span>
                    </span>
                  </div>
                </div>
              )}

              {/* Separated Pedagogical Tip */}
              <p className="inline-flex items-center justify-center gap-2 text-xs sm:text-[13px] text-slate-400 mb-6 max-w-[42ch] leading-snug">
                <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                <span>
                  {canResumeAct
                    ? 'Appuyez-vous sur les réponses notées dans votre cahier pour remonter rapidement.'
                    : 'Notez vos réponses dans votre cahier au fil des niveaux pour progresser plus vite.'}
                </span>
              </p>
            </>
          )}

          {/* Actions */}
          {canUseSecondChance && onResumeLevel ? (
            <div className="w-full flex flex-col gap-3">
              <ActionButton
                variant="primary"
                size="md"
                fullWidth
                onClick={onResumeLevel}
                className="min-h-[46px] whitespace-nowrap"
              >
                <Zap className="w-4 h-4" />
                <span>REPRENDRE AU NIVEAU {level}</span>
              </ActionButton>
              {renderSecondaryLinks()}
            </div>
          ) : canResumeAct && onResumeAct && actCheckpoint && checkpointAct ? (
            <div className="w-full flex flex-col gap-3">
              <ActionButton
                variant="primary"
                size="md"
                fullWidth
                onClick={onResumeAct}
                className="min-h-[46px] whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>
                  REPRENDRE À L&apos;{checkpointAct.label} (NIV. {actCheckpoint.level})
                </span>
              </ActionButton>
              {renderSecondaryLinks()}
            </div>
          ) : (
            <div className="w-full flex flex-col gap-3">
              <ActionButton
                variant="danger"
                size="md"
                fullWidth
                onClick={() => onRetry(nickname)}
                className="min-h-[46px] whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>RELANCER LA SIMULATION</span>
              </ActionButton>
              <div className="flex items-center justify-center pt-1">
                <button
                  type="button"
                  onClick={onGoHome}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors whitespace-nowrap"
                >
                  <Home className="w-3.5 h-3.5 shrink-0" />
                  <span>Retour à l&apos;accueil</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

