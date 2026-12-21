import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Lock,
  LockOpen,
  Heart,
  Award,
  ChevronRight,
  Delete,
  CheckCircle2,
} from 'lucide-react';
import {
  BONUS_MISSIONS,
  type BonusMissionId,
} from '../../components/BonusMissions';
import ActionButton from '../../components/ActionButton';
import GpuCostChallenge from '../../components/GpuCostChallenge';
import ReboundChallenge from '../../components/ReboundChallenge';
import { soundManager } from '../../utils/soundManager';
import { useNaiaSpeech } from '../../utils/useNaiaSpeech';
import SpeechListenButton from '../../components/SpeechListenButton';
import {
  MODAL_BACKDROP_MOTION,
  MODAL_PANEL_MOTION,
  STEP_PANEL_MOTION,
} from '../../utils/motion';
import { UI_SURFACES } from '../../utils/uiTheme';
import { BACK_PRIORITY } from '../../utils/keyboardShortcuts';
import { useBackShortcut } from '../../utils/useBackShortcut';
import {
  validateVaultCode,
  type SecretVaultConfig,
} from '../utils/secretVaultRules';

interface SecretVaultModalProps {
  vault: SecretVaultConfig | null;
  isUnlocked: boolean;
  isCompleted: boolean;
  isDevMode: boolean;
  isMuted?: boolean;
  onUnlockVault: (id: BonusMissionId) => void;
  onCompleteVault: (id: BonusMissionId) => void;
  onMistake?: () => void;
  onClose: () => void;
}

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'BACK'] as const;

export default function SecretVaultModal({
  vault,
  isUnlocked,
  isCompleted,
  isDevMode,
  isMuted,
  onUnlockVault,
  onCompleteVault,
  onMistake,
  onClose,
}: SecretVaultModalProps) {
  const effectiveMuted = isMuted ?? soundManager.isMuted;
  const { speechAvailable, activeSpeechId, stopSpeech, toggleSpeech } = useNaiaSpeech(effectiveMuted);
  const [codeInput, setCodeInput] = useState('');
  const [wrongCodeShake, setWrongCodeShake] = useState(false);
  const [wrongCodeFeedback, setWrongCodeFeedback] = useState(false);
  /** Maintient la vue gros plan 1,65 s au moment du déverrouillage pour savourer l'ouverture fermé → ouvert */
  const [openingReveal, setOpeningReveal] = useState(false);

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const unlockRevealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const mission = vault
    ? BONUS_MISSIONS.find((m) => m.id === vault.id) ?? null
    : null;

  // Reset local modal state whenever a vault opens or changes
  useEffect(() => {
    setCodeInput('');
    setWrongCodeShake(false);
    setWrongCodeFeedback(false);
    setOpeningReveal(false);
    if (unlockRevealTimerRef.current) {
      clearTimeout(unlockRevealTimerRef.current);
      unlockRevealTimerRef.current = null;
    }
    if (vault) {
      const raf = window.requestAnimationFrame(() => {
        closeBtnRef.current?.focus({ preventScroll: true });
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [vault?.id]);

  useEffect(() => {
    return () => {
      if (unlockRevealTimerRef.current) clearTimeout(unlockRevealTimerRef.current);
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    };
  }, []);

  const finishOpeningReveal = useCallback(() => {
    if (unlockRevealTimerRef.current) {
      clearTimeout(unlockRevealTimerRef.current);
      unlockRevealTimerRef.current = null;
    }
    setOpeningReveal(false);
  }, []);

  const submitCode = useCallback(
    (candidate: string) => {
      if (!vault || isUnlocked) return;
      const result = validateVaultCode(vault.id, candidate);
      if (result.valid) {
        setCodeInput(result.sanitized);
        setWrongCodeFeedback(false);
        setWrongCodeShake(false);
        soundManager.playDoorUnlock();
        setOpeningReveal(true);
        onUnlockVault(vault.id);
        if (unlockRevealTimerRef.current) clearTimeout(unlockRevealTimerRef.current);
        unlockRevealTimerRef.current = setTimeout(() => {
          setOpeningReveal(false);
        }, 2000);
      } else {
        soundManager.playError();
        onMistake?.();
        setWrongCodeFeedback(true);
        setWrongCodeShake(true);
        if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
        shakeTimerRef.current = setTimeout(() => {
          setWrongCodeShake(false);
          setCodeInput('');
        }, 480);
      }
    },
    [vault, isUnlocked, onUnlockVault, onMistake]
  );

  const handleDigitPress = useCallback(
    (digit: string) => {
      if (!vault || isUnlocked || wrongCodeShake || openingReveal) return;
      soundManager.playClick();
      setWrongCodeFeedback(false);
      setCodeInput((prev) => {
        if (prev.length >= vault.code.length) return prev;
        const next = prev + digit;
        if (next.length === vault.code.length) {
          window.setTimeout(() => submitCode(next), 120);
        }
        return next;
      });
    },
    [vault, isUnlocked, wrongCodeShake, openingReveal, submitCode]
  );

  const handleClear = useCallback(() => {
    if (!vault || isUnlocked || openingReveal) return;
    soundManager.playClick();
    setCodeInput('');
    setWrongCodeFeedback(false);
  }, [vault, isUnlocked, openingReveal]);

  const handleBackspace = useCallback(() => {
    if (!vault || isUnlocked || openingReveal) return;
    setWrongCodeFeedback(false);
    if (codeInput.length === 0) return;
    soundManager.playClick();
    setCodeInput((prev) => prev.slice(0, -1));
  }, [vault, isUnlocked, openingReveal, codeInput.length]);

  // Keyboard shortcuts: Escape closes, digits type into keypad when locked
  useEffect(() => {
    if (!vault) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (!isUnlocked && !wrongCodeShake && !openingReveal) {
        if (/^[0-9]$/.test(e.key)) {
          e.preventDefault();
          handleDigitPress(e.key);
        } else if (e.key === 'Enter' && codeInput.length === vault.code.length) {
          e.preventDefault();
          submitCode(codeInput);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    vault,
    isUnlocked,
    wrongCodeShake,
    openingReveal,
    codeInput,
    onClose,
    handleDigitPress,
    submitCode,
  ]);

  useBackShortcut(
    () => {
      if (!isUnlocked) {
        if (!wrongCodeShake && !openingReveal) {
          handleBackspace();
        }
        return;
      }
      if (!openingReveal) {
        soundManager.playClick();
        onClose();
      }
    },
    Boolean(vault),
    BACK_PRIORITY.VAULT
  );

  const primaryRewardText = 'Cœurs restaurés + 1 cœur bonus';
  const secondaryRewardText = `+${vault?.rewardPoints ?? 250} pts · Badge Élite`;

  const showCloseupPhase = !isUnlocked || openingReveal;
  const isCrimsonTheme = vault?.accentTheme === 'crimson';
  const isCyanTheme = vault?.accentTheme === 'cyan';

  useEffect(() => {
    stopSpeech();
    return () => stopSpeech();
  }, [vault?.id, showCloseupPhase, isCompleted, effectiveMuted, stopSpeech]);

  return (
    <AnimatePresence>
      {vault && mission && (
        <div
          key={`secret-vault-modal-${vault.id}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="secret-vault-title"
          className="fixed inset-0 z-[105] flex items-center justify-center pt-16 pb-3 sm:pt-[4.25rem] sm:pb-4 px-3 sm:px-5"
        >
          <motion.div
            aria-hidden="true"
            {...MODAL_BACKDROP_MOTION}
            onClick={onClose}
            className={`absolute inset-0 ${UI_SURFACES.modalBackdrop}`}
          />
          <motion.div
            {...MODAL_PANEL_MOTION}
            className={`relative z-10 w-full ${
              !showCloseupPhase && isUnlocked && !isCompleted
                ? 'max-w-4xl'
                : 'max-w-3xl'
            } max-h-[calc(100dvh-5.25rem)] overflow-y-auto rounded-2xl ${UI_SURFACES.modal}`}
          >
            {/* Header — Single-elevation, unboxed metadata */}
            <div className="sticky top-0 z-20 flex items-start justify-between gap-4 px-5 sm:px-7 py-3 bg-[#10141c]/96 border-b border-white/[0.08]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tracking-[0.08em] mb-1">
                  <span
                    className={`inline-flex items-center gap-1.5 ${
                      isCompleted || openingReveal
                        ? 'text-emerald-300'
                        : isUnlocked
                        ? 'text-cyan-300'
                        : 'text-amber-300/95'
                    }`}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : isUnlocked || openingReveal ? (
                      <LockOpen className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                    )}
                    {vault.modalTag}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="text-slate-400">Facultatif</span>
                </div>
                <h2
                  id="secret-vault-title"
                  className="font-display text-lg sm:text-xl font-bold text-[#f4ede0] tracking-[0.02em] leading-tight text-balance"
                >
                  {isUnlocked && !openingReveal ? mission.title : vault.modalTitle}
                </h2>
              </div>

              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                aria-label="Fermer l'archive secrète"
                className={`${UI_SURFACES.iconCloseButton} shrink-0 -mr-1`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <AnimatePresence mode="wait" initial={false}>
              {/* PHASE 1: SEAMLESS SPLIT CLOSE-UP STAGE + MINIMAL DIGICODE (ZERO BOX-IN-BOX) */}
              {showCloseupPhase && (
                <motion.div
                  key="vault-phase-closeup"
                  {...STEP_PANEL_MOTION}
                  className="grid md:grid-cols-[1.25fr_284px] md:divide-x divide-y md:divide-y-0 divide-white/[0.07]"
                >
                  {/* Left: Full-bleed atmospheric close-up stage */}
                  <div
                    data-testid="vault-closeup-stage"
                    data-vault-visual-state={openingReveal || isUnlocked ? 'open' : 'closed'}
                    className="group relative overflow-hidden px-6 py-6 sm:px-8 sm:py-7 flex flex-col justify-between"
                  >
                    {/* Soft ambient room-matched wash (no inner border) */}
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
                        openingReveal || isUnlocked
                          ? 'bg-[radial-gradient(ellipse_at_50%_42%,rgba(16,185,129,0.22)_0%,rgba(16,185,129,0.05)_48%,transparent_78%)]'
                          : isCrimsonTheme
                          ? 'bg-[radial-gradient(ellipse_at_50%_38%,rgba(190,18,60,0.24)_0%,rgba(245,158,11,0.05)_46%,transparent_78%)]'
                          : isCyanTheme
                          ? 'bg-[radial-gradient(ellipse_at_50%_38%,rgba(6,182,212,0.22)_0%,rgba(59,130,246,0.06)_46%,transparent_78%)]'
                          : 'bg-[radial-gradient(ellipse_at_50%_38%,rgba(245,158,11,0.16)_0%,rgba(99,102,241,0.08)_48%,transparent_78%)]'
                      }`}
                    />

                    {/* Subtle top status line */}
                    <div className="relative z-10 flex items-center justify-between gap-2 min-h-[20px]">
                      <span
                        className={`text-[11px] font-mono tracking-wider uppercase ${
                          openingReveal || isUnlocked
                            ? 'text-emerald-300'
                            : 'text-slate-400'
                        }`}
                      >
                        {openingReveal || isUnlocked
                          ? 'Verrou ouvert'
                          : 'Vue rapprochée · Scellé'}
                      </span>
                      {openingReveal ? (
                        <button
                          type="button"
                          onClick={finishOpeningReveal}
                          className="text-xs font-medium text-emerald-300 hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          Ouvrir le dossier
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        speechAvailable && (
                          <SpeechListenButton
                            compact
                            revealOnHover
                            isSpeaking={activeSpeechId === 'vault-intro'}
                            isMuted={effectiveMuted}
                            tone="amber"
                            targetLabel="cette archive"
                            onToggle={() =>
                              toggleSpeech({
                                id: 'vault-intro',
                                blocks: [vault.modalTitle, vault.storyIntro],
                                emotion: 'neutral',
                                persona: 'naia',
                              })
                            }
                          />
                        )
                      )}
                    </div>

                    {/* Zero-jump stacked closed -> open close-up sprites */}
                    <div className="relative z-10 my-5 mx-auto h-48 sm:h-56 w-full max-w-[350px] flex items-center justify-center">
                      <div
                        aria-hidden="true"
                        className="absolute bottom-1 left-[14%] right-[14%] h-7 rounded-full bg-black/75 blur-lg"
                      />
                      <img
                        src={vault.closedSrc}
                        alt={vault.closedLabel}
                        draggable={false}
                        decoding="sync"
                        fetchPriority="high"
                        className={`absolute inset-0 w-full h-full object-contain drop-shadow-[0_16px_28px_rgba(0,0,0,0.78)] transition-all duration-200 ${
                          openingReveal || isUnlocked
                            ? 'opacity-0 scale-[1.01]'
                            : 'opacity-100 scale-100'
                        }`}
                      />
                      <img
                        src={vault.openSrc}
                        alt={vault.unlockedLabel}
                        draggable={false}
                        decoding="sync"
                        fetchPriority="high"
                        className={`absolute inset-0 w-full h-full object-contain drop-shadow-[0_14px_30px_rgba(16,185,129,0.42)] transition-all duration-200 ${
                          openingReveal || isUnlocked
                            ? 'opacity-100 scale-[1.03]'
                            : 'opacity-0 scale-100'
                        }`}
                      />
                    </div>

                    <p className="relative z-10 max-w-md mx-auto text-[13px] text-slate-300 leading-relaxed font-sans text-center">
                      {openingReveal
                        ? 'Déverrouillage confirmé… extraction du dossier classifié en cours.'
                        : vault.storyIntro}
                    </p>
                  </div>

                  {/* Right: Unboxed tactile 3-digit LED keypad */}
                  <div className="px-6 py-6 sm:px-7 sm:py-7 flex flex-col justify-between gap-5 bg-white/[0.015]">
                    <div className="flex flex-col items-center gap-4">
                      <div className="flex items-center justify-between w-full">
                        <span
                          className={`text-[11px] font-mono uppercase tracking-[0.16em] ${
                            openingReveal ? 'text-emerald-300' : 'text-slate-400'
                          }`}
                        >
                          {openingReveal ? 'Accès autorisé' : 'Digicode'}
                        </span>
                        {isDevMode && !openingReveal ? (
                          <button
                            type="button"
                            onClick={() => submitCode(vault.code)}
                            className="text-[11px] font-mono text-indigo-300 hover:text-indigo-200 underline underline-offset-2 transition-colors cursor-pointer"
                          >
                            Code : {vault.code}
                          </button>
                        ) : (
                          <span className="text-[11px] font-mono text-slate-500">
                            3 chiffres
                          </span>
                        )}
                      </div>

                      <motion.div
                        animate={
                          wrongCodeShake
                            ? { x: [-6, 6, -4, 4, 0], transition: { duration: 0.34 } }
                            : { x: 0 }
                        }
                        className="grid grid-cols-3 gap-2.5 w-full"
                        aria-label={`Code saisi : ${codeInput || 'vide'}`}
                      >
                        {Array.from({ length: vault.code.length }).map((_, i) => {
                          const digit = codeInput[i] ?? '';
                          return (
                            <div
                              key={i}
                              data-vault-digit-slot={i}
                              className={`h-13 rounded-xl border flex items-center justify-center font-mono text-xl font-bold tabular-nums ${
                                openingReveal
                                  ? 'bg-emerald-500/18 border-emerald-400/80 text-emerald-200 shadow-[0_0_18px_rgba(16,185,129,0.32)]'
                                  : wrongCodeShake
                                  ? 'bg-rose-500/15 border-rose-400/70 text-rose-200'
                                  : digit
                                  ? 'bg-amber-500/12 border-amber-400/60 text-amber-200 transition-colors duration-100'
                                  : 'bg-white/[0.03] border-white/[0.09] text-slate-600 transition-colors duration-100'
                              }`}
                            >
                              {digit || '·'}
                            </div>
                          );
                        })}
                      </motion.div>

                      <div className="grid grid-cols-3 gap-2 w-full">
                        {KEYPAD_KEYS.map((key) => {
                          if (key === 'C') {
                            return (
                              <button
                                key={key}
                                type="button"
                                disabled={openingReveal}
                                onClick={handleClear}
                                aria-label="Effacer le code"
                                className="h-11 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] disabled:opacity-45 text-xs font-mono font-semibold text-slate-400 hover:text-white transition-colors active:scale-95 cursor-pointer"
                              >
                                C
                              </button>
                            );
                          }
                          if (key === 'BACK') {
                            return (
                              <button
                                key={key}
                                type="button"
                                disabled={openingReveal}
                                onClick={handleBackspace}
                                aria-label="Supprimer le dernier chiffre"
                                className="h-11 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] disabled:opacity-45 flex items-center justify-center text-slate-400 hover:text-white transition-colors active:scale-95 cursor-pointer"
                              >
                                <Delete className="w-4 h-4" />
                              </button>
                            );
                          }
                          return (
                            <button
                              key={key}
                              type="button"
                              disabled={openingReveal}
                              onClick={() => handleDigitPress(key)}
                              className="h-11 rounded-xl bg-white/[0.05] hover:bg-amber-400/18 disabled:opacity-45 border border-white/[0.06] hover:border-amber-300/40 font-mono text-base font-semibold text-slate-100 hover:text-amber-100 transition-colors active:scale-95 cursor-pointer"
                            >
                              {key}
                            </button>
                          );
                        })}
                      </div>

                      {wrongCodeFeedback && (
                        <p className="text-xs text-rose-300/95 leading-snug text-center font-sans">
                          {vault.wrongCodeHint}
                        </p>
                      )}
                    </div>

                    {/* Clean unboxed reward line (zero orphan wrap separators) */}
                    <div className="pt-4 border-t border-white/[0.07] text-[11px] font-mono leading-relaxed">
                      <span className="block text-[10px] uppercase tracking-wider text-slate-500 mb-1">
                        À la clé
                      </span>
                      <span className="block text-emerald-300/95">{primaryRewardText}</span>
                      <span className="block text-slate-400">{secondaryRewardText}</span>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* PHASE 2: CLASSIFIED DOSSIER CHALLENGE */}
              {!showCloseupPhase &&
                isUnlocked &&
                !isCompleted &&
                (vault.id === 'gpu_cost' || vault.id === 'mutualization') && (
                  <GpuCostChallenge
                    key={`vault-gpu-challenge-${vault.id}`}
                    mode={vault.id}
                    variant="modal"
                    headerImageSrc={vault.openSrc}
                    headerImageAlt={vault.unlockedLabel}
                    completionButtonLabel="Récupérer la récompense"
                    onMistake={onMistake}
                    onComplete={() => onCompleteVault(vault.id)}
                  />
                )}

              {!showCloseupPhase &&
                isUnlocked &&
                !isCompleted &&
                vault.id === 'rebound' && (
                  <ReboundChallenge
                    key={`vault-rebound-challenge-${vault.id}`}
                    variant="modal"
                    completionButtonLabel="Récupérer la récompense"
                    onMistake={onMistake}
                    onComplete={() => onCompleteVault(vault.id)}
                  />
                )}

              {/* PHASE 3: COMPLETED REWARD & ARCHIVE SUMMARY */}
              {!showCloseupPhase && isCompleted && (
                <motion.div
                  key={`vault-completed-${vault.id}`}
                  {...STEP_PANEL_MOTION}
                  className="font-sans"
                >
                  <div className="relative overflow-hidden flex flex-col sm:flex-row items-center gap-6 px-6 py-6 sm:px-8 border-b border-white/[0.07] bg-[radial-gradient(ellipse_at_25%_50%,rgba(16,185,129,0.16)_0%,transparent_72%)]">
                    <img
                      src={vault.openSrc}
                      alt={vault.unlockedLabel}
                      className="relative z-10 w-36 h-28 sm:w-44 sm:h-36 object-contain shrink-0 drop-shadow-[0_10px_24px_rgba(16,185,129,0.42)]"
                    />
                    <div className="relative z-10 space-y-2 text-center sm:text-left">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                        <Award className="w-3.5 h-3.5 text-amber-300" />
                        Badge Élite débloqué · {vault.badgeTitle}
                      </span>
                      <h3 className="text-lg font-bold text-white">
                        Archive validée et sécurisée
                      </h3>
                      <div className="flex flex-wrap justify-center sm:justify-start items-center gap-2.5 text-xs font-sans font-medium pt-1">
                        <span className="text-amber-200 font-semibold tabular-nums">
                          +{vault.rewardPoints} pts
                        </span>
                        <span aria-hidden="true" className="text-slate-600">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-amber-300 font-semibold">
                          <Heart className="w-3.5 h-3.5 fill-current" />
                          Cœurs restaurés + 1 cœur bonus
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="group px-6 py-5 sm:px-8 sm:py-6 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                        À retenir de cette archive
                      </h4>
                      {speechAvailable && (
                        <SpeechListenButton
                          compact
                          revealOnHover
                          isSpeaking={activeSpeechId === 'vault-summary'}
                          isMuted={effectiveMuted}
                          tone="emerald"
                          targetLabel="le résumé de cette archive"
                          onToggle={() =>
                            toggleSpeech({
                              id: 'vault-summary',
                              blocks: mission.steps
                                .flatMap((step) => {
                                  const good = step.options.find((o) => o.isCorrect);
                                  return [step.title, good?.feedback ?? ''];
                                })
                                .filter(Boolean),
                              emotion: 'happy',
                              persona: 'naia',
                            })
                          }
                        />
                      )}
                    </div>
                    <div className="divide-y divide-white/[0.07]">
                      {mission.steps.map((step, i) => {
                        const good = step.options.find((o) => o.isCorrect);
                        return (
                          <div
                            key={i}
                            className="py-3 first:pt-0 last:pb-0 text-xs leading-relaxed"
                          >
                            <div className="font-semibold text-emerald-300 mb-1">
                              {step.title}
                            </div>
                            <p className="text-slate-300">{good?.feedback}</p>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex justify-end pt-2">
                      <ActionButton onClick={onClose} size="md">
                        Retour à la salle
                      </ActionButton>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
