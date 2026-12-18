import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { EASE_OUT_EXPO } from '../utils/motion';
import CinematicPlayer from '../v2/components/CinematicPlayer';
import { ACT1_TO_ACT2_CINEMATIC } from '../v2/data/act1Data';
import { ACT2A_TO_2B_CINEMATIC } from '../v2/data/act2CoreData';
import { ACT2_TO_3_CINEMATIC } from '../v2/data/act2GovData';
import { ROOM_CONFIGS } from '../v2/data/roomRegistry';
import { getRoomAssetUrls } from '../v2/utils/assetPreloader';
import type { CinematicPreviewId } from '../components/TeacherLevelSelect';

export function LevelLoadingFallback() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 200);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-[60vh] w-full flex flex-col items-center justify-center p-6 select-none"
    >
      <motion.div
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
        animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
        transition={{ duration: prefersReducedMotion ? 0.12 : 0.22, ease: 'easeOut' }}
        className="relative flex flex-col items-center justify-center gap-3.5 px-8 py-6 rounded-2xl bg-slate-950/75 border border-cyan-400/20 backdrop-blur-xl shadow-[0_18px_48px_rgba(0,0,0,0.55)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-8 rounded-full bg-[radial-gradient(circle,rgba(34,211,238,0.12)_0%,transparent_70%)]"
        />
        <div className="relative w-12 h-12 flex items-center justify-center">
          <div
            aria-hidden="true"
            className={`w-7 h-7 rounded-full border-2 border-cyan-500/25 border-t-cyan-400 ${
              prefersReducedMotion ? '' : 'animate-spin motion-reduce:animate-none'
            }`}
          />
          <span
            aria-hidden="true"
            className="absolute w-1.5 h-1.5 rounded-full bg-cyan-300/75"
          />
        </div>
        <span className="relative font-mono text-xs uppercase tracking-[0.18em] text-slate-300/90 text-center">
          Chargement…
        </span>
      </motion.div>
    </div>
  );
}

interface TransitionCinematicsProps {
  activeCinematic: CinematicPreviewId | null;
  nickname?: string;
  isMuted: boolean;
  onToggleMute: () => void;
  onComplete: (id: CinematicPreviewId) => void;
}

export function TransitionCinematics({
  activeCinematic,
  nickname,
  isMuted,
  onToggleMute,
  onComplete,
}: TransitionCinematicsProps) {
  return (
    <AnimatePresence>
      {activeCinematic === 'act1-to-2' && (
        <CinematicPlayer
          key="act1-to-2-cinematic"
          title="Vers le Cœur d'HYDRA"
          subtitle="Entrée dans l'Acte II"
          agentName={nickname}
          slides={ACT1_TO_ACT2_CINEMATIC}
          nextRoomAssets={getRoomAssetUrls(ROOM_CONFIGS.salle2, 'alert')}
          finalCtaLabel="Entrer dans l'Acte II"
          ambienceMode="governance"
          isMuted={isMuted}
          onToggleMute={onToggleMute}
          onComplete={() => onComplete('act1-to-2')}
        />
      )}
      {activeCinematic === 'act2a-to-2b' && (
        <CinematicPlayer
          key="act2a-to-2b-cinematic"
          title="Vers la Gouvernance"
          subtitle="Entrée dans l'Acte III"
          agentName={nickname}
          slides={ACT2A_TO_2B_CINEMATIC}
          nextRoomAssets={getRoomAssetUrls(ROOM_CONFIGS.salle3, 'alert')}
          finalCtaLabel="Entrer dans l'Acte III"
          ambienceMode="governance"
          isMuted={isMuted}
          onToggleMute={onToggleMute}
          onComplete={() => onComplete('act2a-to-2b')}
        />
      )}
      {activeCinematic === 'act2-to-3' && (
        <CinematicPlayer
          key="act2-to-3-cinematic"
          title="Vers le Mode Symbiose"
          subtitle="Entrée dans l'Acte IV"
          agentName={nickname}
          slides={ACT2_TO_3_CINEMATIC}
          nextRoomAssets={getRoomAssetUrls(ROOM_CONFIGS.salle4, 'alert')}
          finalCtaLabel="Entrer dans l'Acte IV"
          ambienceMode="calm"
          isMuted={isMuted}
          onToggleMute={onToggleMute}
          onComplete={() => onComplete('act2-to-3')}
        />
      )}
    </AnimatePresence>
  );
}

interface AppFeedbackOverlaysProps {
  isSuccessFlash: boolean;
  shieldAbsorbedVisible: boolean;
  prefersReducedMotion: boolean | null;
}

export function AppFeedbackOverlays({
  isSuccessFlash,
  shieldAbsorbedVisible,
  prefersReducedMotion,
}: AppFeedbackOverlaysProps) {
  return (
    <>
      <AnimatePresence>
        {isSuccessFlash && !prefersReducedMotion && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: [0, 0.4, 0], scale: [0.8, 1.2, 1.5] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="fixed inset-0 z-[120] bg-emerald-400 pointer-events-none flex items-center justify-center"
          >
            <div className="w-full h-full bg-[radial-gradient(circle,white_0%,transparent_70%)] opacity-50" />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {shieldAbsorbedVisible && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
            role="status"
            aria-live="polite"
            className="fixed top-[62px] left-1/2 -translate-x-1/2 z-[125] pointer-events-none px-4 py-2 rounded-xl bg-slate-950/92 backdrop-blur-xl border border-amber-400/55 text-amber-200 text-xs font-mono font-semibold shadow-[0_12px_36px_rgba(0,0,0,0.65)] whitespace-nowrap"
          >
            Cœur bonus consommé · Vos 3 cœurs restent intacts
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

const BACKGROUND_PARTICLES = Array.from({ length: 15 }, (_, i) => {
  const seed = (i * 37 + 13) % 100;
  const size = 2 + ((i * 7) % 4);
  const driftPx = Math.round(Math.sin(i) * 42);
  return {
    id: i,
    size,
    startX: `${seed}%`,
    driftPx,
    opacity: 0.12 + ((i * 3) % 3) * 0.08,
    duration: 14 + (i % 10),
    delay: (i * 1.9) % 20,
  };
});

// Optimized Act-Colored Static Bokeh Background Component (GPU-cached static bokeh, 0 backdrop-blur, pure CSS particles)
export const ActBokehBackground = React.memo(({ level }: { level: number }) => {
  const prefersReducedMotion = useReducedMotion();
  const actBackdrop =
    level <= 3
      ? '/chapters/acte-1.webp'
      : level <= 8
      ? '/chapters/acte-2.webp'
      : level <= 10
      ? '/chapters/acte-3.webp'
      : '/chapters/acte-4.webp';

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-slate-950 select-none">
      {/* Static Act bokeh backdrop (never animates -> blurred texture cached once on GPU) */}
      <img
        src={actBackdrop}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center scale-105 blur-md opacity-[0.40] select-none"
      />

      {/* Balanced radial vignette: deep readable puzzle center + luminous Act color ambience in margins */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_58%_68%_at_50%_52%,rgba(2,6,23,0.82)_0%,rgba(2,6,23,0.58)_58%,rgba(2,6,23,0.34)_100%)]" />
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/65 via-transparent to-slate-950/75" />

      {/* Subtle floating ambient particles (pure CSS compositor, skipped if reducedMotion) */}
      {!prefersReducedMotion &&
        BACKGROUND_PARTICLES.map((p) => (
          <div
            key={p.id}
            className="absolute top-0 rounded-full bg-cyan-400/20 bg-ambient-particle"
            style={
              {
                width: `${p.size}px`,
                height: `${p.size}px`,
                left: p.startX,
                '--bg-drift-x': `${p.driftPx}px`,
                '--bg-particle-opacity': p.opacity,
                animationDuration: `${p.duration}s`,
                animationDelay: `-${p.delay.toFixed(1)}s`,
              } as React.CSSProperties
            }
          />
        ))}
    </div>
  );
});
