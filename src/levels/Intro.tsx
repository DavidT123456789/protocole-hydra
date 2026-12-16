import { useState, useEffect, type FormEvent } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Play, RotateCcw, Trophy } from 'lucide-react';
import NaiaDialogue from '../components/NaiaDialogue';
import CinematicPlayer from '../v2/components/CinematicPlayer';
import HydraSmokeCanvas from '../v2/components/HydraSmokeCanvas';
import ParallaxBackdrop25D from '../v2/components/ParallaxBackdrop25D';
import { SMOKE_PUFF_URLS } from '../v2/utils/smokePlumeMath';
import type { ParallaxLayer } from '../v2/types';
import { PROLOGUE_CINEMATIC } from '../v2/data/act1Data';
import { ROOM_CONFIGS, getRoomForLevel } from '../v2/data/roomRegistry';
import {
  getCinematicAssetUrls,
  getRoomAssetUrls,
  isImageDecoded,
  pinActiveImageUrls,
  preloadImageUrls,
} from '../v2/utils/assetPreloader';
import { LEVEL_NAMES, MISSION_ACTS, TOTAL_PLAYABLE_LEVELS, OUTRO_LEVEL } from '../constants';
import { EASE_OUT_EXPO, EASE_IN_OUT } from '../utils/motion';
import { UI_BUTTONS } from '../utils/uiTheme';

const TITLE_HD_COMPOSITE = '/v2/title/hd-composite.webp';

const TITLE_PARALLAX_LAYERS: ParallaxLayer[] = [
  { id: 'title-sky', src: '/v2/title/hd-layer-1-sky.webp', depth: 0.08, scale: 1.01 },
  { id: 'title-skyline', src: '/v2/title/hd-layer-2-skyline.webp', depth: 0.18, scale: 1.015 },
  { id: 'title-hydra', src: '/v2/title/hd-layer-3-hydra.webp', depth: 0.3, scale: 1.02 },
  { id: 'title-river', src: '/v2/title/hd-layer-4-river.webp', depth: 0.46, scale: 1.025 },
  { id: 'title-window', src: '/v2/title/hd-layer-5-window.webp', depth: 1.55, scale: 1.06 },
];

let hasPlayedAppIntro = false;

export default function Intro({ onStart, hasSavedGame, savedGameInfo, onLoadGame, isMuted, onToggleMute, onBriefingOpenChange, onSplashActiveChange, skipSplash = false }: { 
  onStart: (name: string) => void; 
  hasSavedGame?: boolean;
  savedGameInfo?: {
    level: number;
    score: number;
    elapsedSeconds: number;
    nickname?: string;
    isLockedOut?: boolean;
    isActCheckpointOver?: boolean;
    actCheckpointLabel?: string;
    actCheckpointLevel?: number;
    actCheckpointScore?: number;
  } | null;
  onLoadGame?: () => void;
  isMuted?: boolean;
  onToggleMute?: () => void;
  onBriefingOpenChange?: (open: boolean) => void;
  onSplashActiveChange?: (isSplash: boolean) => void;
  skipSplash?: boolean;
  key?: string 
}) {
  const prefersReducedMotion = useReducedMotion();
  const [isInitialLaunch] = useState(() => !hasPlayedAppIntro);
  const [isNaiaRevealed, setIsNaiaRevealed] = useState(() => {
    if (skipSplash) return true;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return true;
    }
    return false;
  });
  const [name, setName] = useState('');
  const [showNewGameForm, setShowNewGameForm] = useState(false);
  const [briefingAgentName, setBriefingAgentName] = useState<string | null>(null);
  const [splashCompositeLoaded, setSplashCompositeLoaded] = useState(
    () => isNaiaRevealed || isImageDecoded(TITLE_HD_COMPOSITE)
  );

  const savedResumeRoom =
    hasSavedGame && savedGameInfo && savedGameInfo.level >= 1 && savedGameInfo.level <= TOTAL_PLAYABLE_LEVELS
      ? getRoomForLevel(
          savedGameInfo.isActCheckpointOver && savedGameInfo.actCheckpointLevel
            ? savedGameInfo.actCheckpointLevel
            : savedGameInfo.level
        )
      : null;

  const warmSavedRoom = () => {
    if (!savedResumeRoom) return;
    preloadImageUrls(getRoomAssetUrls(savedResumeRoom, 'alert'), 'high');
  };

  const warmPrologueStart = () => {
    preloadImageUrls(getCinematicAssetUrls(PROLOGUE_CINEMATIC.slice(0, 2)), 'high');
  };

  useEffect(() => {
    hasPlayedAppIntro = true;
    const layerUrls = [...TITLE_PARALLAX_LAYERS.map((l) => l.src), ...SMOKE_PUFF_URLS];
    const titleUrls = [TITLE_HD_COMPOSITE, ...layerUrls];
    pinActiveImageUrls(titleUrls);

    // Ensure composite always gets top priority first; if revealed immediately (?autostart=1 / skipSplash), load layers immediately too
    if (isNaiaRevealed) {
      preloadImageUrls(layerUrls, 'high');
    } else {
      preloadImageUrls([TITLE_HD_COMPOSITE], 'high');
    }

    // Safety timer so parallax layers still mount even if composite onLoad fires late or fails
    const fallbackTimer = splashCompositeLoaded
      ? null
      : window.setTimeout(() => setSplashCompositeLoaded(true), 450);

    return () => {
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
    };
  }, [isNaiaRevealed, splashCompositeLoaded]);

  // Once the visible splash backdrop is ready, decode the 5 parallax layers cleanly, then warm the likely next screen on idle
  useEffect(() => {
    if (!splashCompositeLoaded) return;
    const layerUrls = [...TITLE_PARALLAX_LAYERS.map((l) => l.src), ...SMOKE_PUFF_URLS];
    preloadImageUrls(layerUrls, isNaiaRevealed ? 'high' : 'normal');

    const idleTargets = savedResumeRoom
      ? getRoomAssetUrls(savedResumeRoom, 'alert')
      : getCinematicAssetUrls(PROLOGUE_CINEMATIC.slice(0, 2));

    return preloadImageUrls(idleTargets, 'idle');
  }, [splashCompositeLoaded, isNaiaRevealed, savedResumeRoom]);

  useEffect(() => {
    onBriefingOpenChange?.(briefingAgentName !== null);
    return () => onBriefingOpenChange?.(false);
  }, [briefingAgentName, onBriefingOpenChange]);

  useEffect(() => {
    const isSplash = !isNaiaRevealed && briefingAgentName === null;
    onSplashActiveChange?.(isSplash);
    return () => onSplashActiveChange?.(false);
  }, [isNaiaRevealed, briefingAgentName, onSplashActiveChange]);

  useEffect(() => {
    if (isNaiaRevealed || briefingAgentName !== null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (hasSavedGame && onLoadGame) {
          onLoadGame();
        } else {
          setIsNaiaRevealed(true);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isNaiaRevealed, briefingAgentName, hasSavedGame, onLoadGame]);

  useEffect(() => {
    if (!hasSavedGame) {
      setShowNewGameForm(false);
    }
  }, [hasSavedGame]);

  const isFinished = savedGameInfo?.level === OUTRO_LEVEL;
  const savedAgentLabel = savedGameInfo?.nickname
    ? savedGameInfo.nickname.toLowerCase().startsWith('agent')
      ? savedGameInfo.nickname
      : `Agent ${savedGameInfo.nickname}`
    : 'Partie en cours';

  const handleRevealNaia = () => {
    if (!isNaiaRevealed) {
      setIsNaiaRevealed(true);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setBriefingAgentName(name.trim() || 'Agent Anonyme');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <AnimatePresence mode="wait">
      {briefingAgentName !== null ? (
        <CinematicPlayer
          key="prologue-cinematic"
          title="Prologue · Alerte sur le Bassin"
          subtitle={`Briefing — ${briefingAgentName}`}
          slides={PROLOGUE_CINEMATIC}
          nextRoomAssets={getRoomAssetUrls(ROOM_CONFIGS.salle1, 'alert')}
          finalCtaLabel="Entrer dans la station"
          ambienceMode="governance"
          isMuted={isMuted}
          onToggleMute={onToggleMute}
          onBack={() => setBriefingAgentName(null)}
          onComplete={() => onStart(briefingAgentName)}
        />
      ) : (
        <motion.div
          key="welcome"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.25, ease: EASE_OUT_EXPO } }}
          exit={{ opacity: 0, transition: { duration: 0.16, ease: EASE_IN_OUT } }}
          className="w-full"
        >
          {/* Full-Bleed 5-Plane 2.5D HD Command-Room Backdrop */}
          <ParallaxBackdrop25D
            layers={TITLE_PARALLAX_LAYERS}
            fallbackSrc={TITLE_HD_COMPOSITE}
            maxShiftX={26}
            maxShiftY={10}
            ambientDrift={isNaiaRevealed}
            ambientAmplitudeX={0.14}
            ambientAmplitudeY={0.08}
            mountLayers={isNaiaRevealed}
            layerFetchPriority="high"
            beforeLayerIndex={2}
            beforeLayersSlot={
              isNaiaRevealed ? (
                <HydraSmokeCanvas
                  pass="back"
                  reducedMotion={Boolean(prefersReducedMotion)}
                  paused={!isNaiaRevealed}
                />
              ) : null
            }
            betweenLayerIndex={2}
            betweenLayersSlot={
              isNaiaRevealed && !prefersReducedMotion ? (
                <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
                  {/* Subtle HYDRA red thermal breath locked to the HYDRA plane */}
                  <div className="absolute right-[14%] top-[44%] w-72 h-44 rounded-full bg-[radial-gradient(circle,rgba(239,68,68,0.22)_0%,transparent_72%)] blur-3xl animate-pulse" />
                </div>
              ) : null
            }
            className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden"
          >
            {/* Progressive Unblur Layer: cached blurred HD composite that smoothly dissolves on Start and unmounts once sharp */}
            <AnimatePresence>
              {!isNaiaRevealed && (
                <motion.div
                  key="splash-blur-overlay"
                  aria-hidden="true"
                  initial={false}
                  animate={{ opacity: 1, scale: 1.04 }}
                  exit={{
                    opacity: 0,
                    scale: 1,
                    transition: {
                      duration: prefersReducedMotion ? 0 : 1.05,
                      ease: EASE_OUT_EXPO,
                    },
                  }}
                  className="absolute inset-0 pointer-events-none select-none overflow-hidden"
                >
                  <img
                    src={TITLE_HD_COMPOSITE}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    decoding="async"
                    fetchPriority="high"
                    onLoad={() => setSplashCompositeLoaded(true)}
                    onError={() => setSplashCompositeLoaded(true)}
                    className="absolute inset-0 w-full h-full object-cover object-center scale-105 blur-md brightness-90"
                  />
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_65%_60%_at_50%_46%,rgba(2,6,23,0.38)_0%,rgba(2,6,23,0.68)_100%)]" />
                </motion.div>
              )}
            </AnimatePresence>

            <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-slate-950/68 via-slate-950/22 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 h-[32%] bg-gradient-to-t from-slate-950/88 via-slate-950/42 to-transparent" />
          </ParallaxBackdrop25D>

          {/* Open Cinematic Title Screen: Phase 1 (Clean Splash) -> Phase 2 (NAÏA Command Deck) */}
          <div
            onClick={!isNaiaRevealed ? handleRevealNaia : undefined}
            className={`relative z-10 min-h-[calc(100dvh-8.75rem)] flex flex-col justify-between max-w-5xl w-full mx-auto px-1 sm:px-4 font-sans ${
              !isNaiaRevealed ? 'cursor-pointer' : ''
            }`}
          >
            {/* Title & Subtitle Lockup (glides smoothly from centered splash hero to upper-center ceiling slot) */}
            <div
              className={`text-center transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                isNaiaRevealed
                  ? '-mt-2 sm:-mt-1 pt-0 sm:pt-1.5 space-y-1.5'
                  : 'mt-[17vh] sm:mt-[20vh] space-y-2.5'
              }`}
            >
              <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.92)]">
                <motion.span
                  initial={
                    prefersReducedMotion
                      ? false
                      : {
                          opacity: 0,
                          y: isInitialLaunch ? 8 : 4,
                        }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: isInitialLaunch ? 0.48 : 0.24,
                    delay: isInitialLaunch ? 0.12 : 0.04,
                    ease: EASE_OUT_EXPO,
                  }}
                  className="block font-mono text-xs sm:text-[13px] font-bold uppercase tracking-[0.34em] text-cyan-300 mb-1.5 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]"
                >
                  PROTOCOLE
                </motion.span>
                <motion.span
                  initial={
                    prefersReducedMotion
                      ? false
                      : {
                          opacity: 0,
                          y: isInitialLaunch ? 12 : 6,
                        }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: isInitialLaunch ? 0.54 : 0.26,
                    delay: isInitialLaunch ? 0.2 : 0.07,
                    ease: EASE_OUT_EXPO,
                  }}
                  className="inline-block tracking-[0.06em]"
                >
                  HYDRA
                </motion.span>
              </h1>
              <motion.p
                initial={prefersReducedMotion ? false : { opacity: 0, y: isInitialLaunch ? 8 : 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: isInitialLaunch ? 0.46 : 0.24,
                  delay: isInitialLaunch ? 0.28 : 0.1,
                  ease: EASE_OUT_EXPO,
                }}
                className="text-xs sm:text-sm font-medium text-slate-200/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]"
              >
                Escape game · IA &amp; Eau · <span className="font-semibold tabular-nums text-white">{MISSION_ACTS.length}&nbsp;actes</span> ·{' '}
                <span className="font-semibold tabular-nums text-white">{TOTAL_PLAYABLE_LEVELS}&nbsp;niveaux</span>
              </motion.p>
            </div>

            {/* Open Panoramic Breathing Room */}
            <div className="flex-1 min-h-[48px] sm:min-h-[96px]" aria-hidden="true" />

            {/* Phase 1: Clean "Cliquer pour démarrer" prompt (No NAÏA, zero extra text) | Phase 2: NAÏA Command Deck */}
            <AnimatePresence mode="wait">
              {!isNaiaRevealed ? (
                <motion.div
                  key="splash-cta"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10, scale: 0.96, transition: { duration: 0.22, ease: EASE_IN_OUT } }}
                  transition={{
                    duration: isInitialLaunch ? 0.52 : 0.28,
                    delay: isInitialLaunch ? 0.34 : 0.12,
                    ease: EASE_OUT_EXPO,
                  }}
                  className="w-full flex flex-col items-center gap-3 pb-[10vh] sm:pb-[12vh]"
                >
                  <button
                    type="button"
                    data-start="true"
                    onMouseEnter={hasSavedGame ? warmSavedRoom : undefined}
                    onFocus={hasSavedGame ? warmSavedRoom : undefined}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (hasSavedGame && onLoadGame) {
                        onLoadGame();
                      } else {
                        handleRevealNaia();
                      }
                    }}
                    className="group relative inline-flex items-center justify-center gap-2.5 h-10 px-5 rounded-lg font-medium text-[13px] sm:text-sm tracking-[0.01em] text-slate-100 hover:text-white bg-slate-950/50 hover:bg-slate-950/75 backdrop-blur-md border border-white/[0.16] hover:border-emerald-300/50 transition-colors duration-200 active:opacity-85 cursor-pointer whitespace-nowrap"
                  >
                    {hasSavedGame && onLoadGame ? (
                      isFinished ? (
                        <Trophy className="w-4 h-4 text-emerald-400 shrink-0 transition-transform duration-200 group-hover:scale-105" />
                      ) : (
                        <RotateCcw className="w-4 h-4 text-cyan-300 shrink-0 transition-transform duration-200 group-hover:-rotate-45" />
                      )
                    ) : (
                      <Play className="w-4 h-4 text-emerald-400 fill-emerald-400 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
                    )}
                    <span>
                      {hasSavedGame && onLoadGame
                        ? isFinished
                          ? 'Voir le dossier final'
                          : 'Reprendre la mission'
                        : 'Cliquer pour démarrer'}
                    </span>
                  </button>

                  {hasSavedGame && onLoadGame && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowNewGameForm(true);
                        handleRevealNaia();
                      }}
                      className="text-xs font-medium text-slate-300/80 hover:text-white px-3 py-1 rounded-lg hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                      Nouvelle partie
                    </button>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="naia-command-deck"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.58,
                    delay: 0.12,
                    ease: EASE_OUT_EXPO,
                  }}
                  className="w-full space-y-2.5"
                >
                  <NaiaDialogue
                    variant="deck"
                    hideHintButton
                    emotion="alert"
                    avatarStatusNote="Alerte hydrique en cours : HYDRA vide les réserves d'eau de la ville."
                    typingDelayMs={prefersReducedMotion ? 0 : 280}
                    message={
                      <>
                        Agent, situation critique. Le réseau central{' '}
                        <strong className="text-rose-300 font-mono">HYDRA</strong> assèche les réserves d'eau de la ville pour refroidir ses serveurs : infiltrez ses systèmes et coupez la surchauffe avant la pénurie. On&nbsp;compte&nbsp;sur&nbsp;vous&nbsp;!
                      </>
                    }
                    deckActionSlot={
                      hasSavedGame && !showNewGameForm ? (
                        <div className="lg:min-h-[112px] flex flex-col justify-center space-y-2.5">
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
                              {isFinished
                                ? 'Dossier final prêt'
                                : savedGameInfo?.isActCheckpointOver
                                ? 'Point de contrôle disponible'
                                : savedGameInfo?.isLockedOut
                                ? 'Seconde chance disponible'
                                : savedAgentLabel}
                            </div>
                            {savedGameInfo && (
                              <div className="text-[13px] font-bold text-white truncate">
                                {isFinished
                                  ? `${savedGameInfo.nickname ? `${savedGameInfo.nickname} · ` : ''}${savedGameInfo.score} pts`
                                  : savedGameInfo.isActCheckpointOver && savedGameInfo.actCheckpointLevel
                                  ? `${savedGameInfo.actCheckpointLabel ? `${savedGameInfo.actCheckpointLabel} · ` : ''}Niveau ${savedGameInfo.actCheckpointLevel}/${TOTAL_PLAYABLE_LEVELS} : ${LEVEL_NAMES[savedGameInfo.actCheckpointLevel] || `Mission ${savedGameInfo.actCheckpointLevel}`}`
                                  : `Niveau ${savedGameInfo.level}/${TOTAL_PLAYABLE_LEVELS} : ${LEVEL_NAMES[savedGameInfo.level] || `Mission ${savedGameInfo.level}`}`}
                              </div>
                            )}
                            {savedGameInfo && (
                              <div className="font-mono text-[11px] text-slate-400 truncate">
                                {isFinished
                                  ? 'Brevet final & attestation A4 prêts'
                                  : savedGameInfo.isActCheckpointOver
                                  ? `${savedGameInfo.actCheckpointScore ?? savedGameInfo.score} pts · Reprise début d'acte`
                                  : `${savedGameInfo.score} pts · Progression sauvegardée`}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onMouseEnter={warmSavedRoom}
                            onFocus={warmSavedRoom}
                            onClick={onLoadGame}
                            className={`${UI_BUTTONS.base} ${UI_BUTTONS.cyan} w-full h-9.5 sm:h-9 px-3.5 text-[13px]`}
                          >
                            {isFinished ? (
                              <>
                                <Trophy className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                                <span>Revoir mon dossier</span>
                              </>
                            ) : (
                              <>
                                <RotateCcw className="w-3.5 h-3.5 text-cyan-300 shrink-0 transition-transform duration-150 group-hover:-rotate-45" />
                                <span>Reprendre la mission</span>
                              </>
                            )}
                          </button>
                        </div>
                      ) : (
                        <form onSubmit={handleSubmit} className="lg:min-h-[112px] flex flex-col justify-center space-y-2">
                          <label htmlFor="agent-name" className="sr-only">
                            Pseudo de l'agent
                          </label>
                          <input
                            id="agent-name"
                            type="text"
                            autoFocus={!hasSavedGame || showNewGameForm}
                            value={name}
                            onFocus={warmPrologueStart}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Votre pseudo d'agent"
                            className="w-full h-9.5 sm:h-9 bg-white/[0.04] hover:bg-white/[0.06] focus:bg-white/[0.07] border border-white/[0.09] hover:border-white/[0.16] rounded-lg px-3 text-white text-center lg:text-left font-sans text-[13px] placeholder:text-slate-500 focus:outline-none focus:border-cyan-300/45 transition-colors"
                            maxLength={20}
                          />
                          <button
                            type="submit"
                            onMouseEnter={warmPrologueStart}
                            onFocus={warmPrologueStart}
                            className={`${UI_BUTTONS.base} ${UI_BUTTONS.primary} w-full h-9.5 sm:h-9 px-3.5 text-[13px]`}
                          >
                            <Play className="w-3 h-3 text-emerald-300 fill-emerald-300 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
                            <span>Démarrer la mission</span>
                          </button>
                        </form>
                      )
                    }
                  />

                  {/* Slim Quiet Secondary Utility Row Below the Deck (Aligned beneath the action column on desktop) */}
                  {hasSavedGame && (
                    <div className="flex items-center justify-center lg:justify-end text-xs">
                      <div className="lg:w-[276px] xl:w-[296px] flex items-center justify-center">
                        {!showNewGameForm ? (
                          <button
                            type="button"
                            onClick={() => setShowNewGameForm(true)}
                            className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-emerald-200 font-semibold transition-colors drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)] cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>Commencer une nouvelle partie</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setShowNewGameForm(false)}
                            className="inline-flex items-center gap-1.5 text-cyan-300 hover:text-cyan-200 font-semibold transition-colors drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)] cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Revenir à la partie sauvegardée</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
