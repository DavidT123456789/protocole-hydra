import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BookOpen, ChevronLeft, ChevronRight, Lock, X } from 'lucide-react';
import { TERM_DISCOVERY_POINTS, TOTAL_PLAYABLE_LEVELS } from '../constants';
import { MODAL_BACKDROP_MOTION, MODAL_PANEL_MOTION, EASE_OUT_EXPO } from '../utils/motion';
import { soundManager } from '../utils/soundManager';
import { BACK_PRIORITY } from '../utils/keyboardShortcuts';
import { useBackShortcut } from '../utils/useBackShortcut';
import { useNaiaSpeech } from '../utils/useNaiaSpeech';
import SpeechListenButton from './SpeechListenButton';
import { UI_SURFACES } from '../utils/uiTheme';
import { TERMS_DICTIONARY } from './TechTerm';
import {
  getGlossaryTermImage,
  shouldShowGlossaryTermCode,
  getAdjacentGlossaryTerm,
} from '../utils/glossaryAssets';

type GlossaryFilter = 'all' | 'discovered' | 'locked';

interface GlossaryModalProps {
  discoveredTerms: string[];
  isDevMode: boolean;
  level: number;
  isMuted?: boolean;
  onClose: () => void;
}

export default function GlossaryModal({
  discoveredTerms,
  isDevMode,
  level,
  isMuted,
  onClose,
}: GlossaryModalProps) {
  const effectiveMuted = isMuted ?? soundManager.isMuted;
  const { speechAvailable, activeSpeechId, stopSpeech, toggleSpeech } = useNaiaSpeech(effectiveMuted);
  const [filter, setFilter] = useState<GlossaryFilter>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [zoomedTerm, setZoomedTerm] = useState<string | null>(null);

  const { allEntries, discoveredEntries, discoveredCount, lockedCount, filteredEntries } =
    useMemo(() => {
      const entries = Object.entries(TERMS_DICTIONARY).map(([term, item]) => ({
        term,
        item,
        imageSrc: getGlossaryTermImage(term),
        isDiscovered: discoveredTerms.includes(term) || isDevMode,
      }));
      const discoveredList = entries.filter((entry) => entry.isDiscovered);
      const discovered = discoveredList.length;
      const locked = entries.length - discovered;
      const visible = entries
        .filter((entry) => {
          if (filter === 'discovered') return entry.isDiscovered;
          if (filter === 'locked') return !entry.isDiscovered;
          return true;
        })
        .sort((a, b) => Number(b.isDiscovered) - Number(a.isDiscovered));

      return {
        allEntries: entries,
        discoveredEntries: discoveredList,
        discoveredCount: discovered,
        lockedCount: locked,
        filteredEntries: visible,
      };
    }, [discoveredTerms, isDevMode, filter]);

  const discoveredTermKeys = useMemo(
    () => discoveredEntries.map((entry) => entry.term),
    [discoveredEntries]
  );

  const zoomedEntry = useMemo(
    () => (zoomedTerm ? discoveredEntries.find((entry) => entry.term === zoomedTerm) ?? null : null),
    [zoomedTerm, discoveredEntries]
  );

  useEffect(() => {
    stopSpeech();
    return () => stopSpeech();
  }, [filter, zoomedTerm, effectiveMuted, stopSpeech]);

  // Capture Escape & Arrow keys while the zoomed illustration overlay is open
  useEffect(() => {
    if (!zoomedEntry) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setZoomedTerm(null);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const next = getAdjacentGlossaryTerm(discoveredTermKeys, zoomedEntry.term, 1);
        if (next) setZoomedTerm(next);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prev = getAdjacentGlossaryTerm(discoveredTermKeys, zoomedEntry.term, -1);
        if (prev) setZoomedTerm(prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [zoomedEntry, discoveredTermKeys]);

  useBackShortcut(
    () => setZoomedTerm(null),
    Boolean(zoomedEntry),
    BACK_PRIORITY.ZOOM_OVERLAY
  );

  const handleStepZoom = (direction: -1 | 1) => {
    if (!zoomedEntry) return;
    const next = getAdjacentGlossaryTerm(discoveredTermKeys, zoomedEntry.term, direction);
    if (next) setZoomedTerm(next);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="glossary-modal-title"
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4"
    >
      <motion.div
        aria-hidden="true"
        {...MODAL_BACKDROP_MOTION}
        onClick={onClose}
        className={`absolute inset-0 ${UI_SURFACES.modalBackdrop}`}
      />
      <motion.div
        {...MODAL_PANEL_MOTION}
        className={`relative z-10 ${UI_SURFACES.modal} rounded-2xl max-w-4xl w-full h-[min(46rem,86vh)] flex flex-col overflow-hidden`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/[0.08] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <BookOpen className="w-5 h-5 text-emerald-300 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="glossary-modal-title"
                className="text-base font-semibold text-white leading-tight truncate"
              >
                Glossaire technique
              </h2>
              <p className="text-xs font-mono tabular-nums text-slate-400 mt-0.5">
                <span className="text-slate-100 font-semibold">{discoveredCount}</span>/
                {allEntries.length} découverts
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le glossaire"
            className={`${UI_SURFACES.iconCloseButton} shrink-0`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter & Single Discovery Hint */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-2.5 border-b border-white/[0.06] bg-white/[0.015] shrink-0">
          <div
            className={UI_SURFACES.segmentedTrack}
            role="group"
            aria-label="Filtrer les termes du glossaire"
          >
            {(
              [
                { id: 'all', label: `Tous (${allEntries.length})` },
                { id: 'discovered', label: `Découverts (${discoveredCount})` },
                { id: 'locked', label: `À trouver (${lockedCount})` },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active ? 'bg-white/[0.11] text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {lockedCount > 0 ? (
            <span className="text-xs text-slate-400">
              {level <= TOTAL_PLAYABLE_LEVELS
                ? `Survolez un terme en mission pour le débloquer (+${TERM_DISCOVERY_POINTS} pts)`
                : 'Survolez un terme en mission pour débloquer sa définition'}
            </span>
          ) : (
            <span className="text-xs text-slate-400">
              Cliquez sur une fiche pour agrandir l&apos;illustration
            </span>
          )}
        </div>

        {/* Term Grid */}
        <div className="overflow-y-auto overscroll-contain flex-1 p-4 sm:p-5">
          {filteredEntries.length === 0 ? (
            <div className="min-h-full flex items-center justify-center px-4 text-center text-sm text-slate-400">
              {filter === 'discovered'
                ? 'Aucun terme découvert pour le moment. Survolez les mots soulignés dans la mission.'
                : 'Tous les termes techniques ont été découverts.'}
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {filteredEntries.map(({ term, item, imageSrc, isDiscovered }) =>
                isDiscovered ? (
                  <div
                    key={term}
                    role="button"
                    tabIndex={0}
                    onClick={() => setZoomedTerm(term)}
                    onKeyDown={(e) => {
                      if (
                        (e.key === 'Enter' || e.key === ' ') &&
                        !(e.target instanceof HTMLButtonElement)
                      ) {
                        e.preventDefault();
                        setZoomedTerm(term);
                      }
                    }}
                    aria-label={`Agrandir la fiche ${item.title}`}
                    className={`group p-3.5 rounded-xl ${UI_SURFACES.card} hover:bg-white/[0.06] hover:border-white/[0.16] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 transition-colors flex items-center gap-3.5 text-left cursor-zoom-in`}
                  >
                    {imageSrc && !failedImages[term] && (
                      <div className="w-[76px] h-[76px] sm:w-[88px] sm:h-[88px] shrink-0 flex items-center justify-center">
                        <img
                          src={imageSrc}
                          alt=""
                          aria-hidden="true"
                          width={640}
                          height={640}
                          decoding="async"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [term]: true }))
                          }
                          className="w-full h-full object-contain drop-shadow-[0_8px_12px_rgba(0,0,0,0.55)] transition-transform duration-200 ease-out group-hover:scale-[1.1]"
                        />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 flex flex-col gap-1.5 self-start">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
                          <h3 className="text-[13.5px] font-semibold text-white leading-snug">
                            {item.title}
                          </h3>
                          {shouldShowGlossaryTermCode(term, item.title) && (
                            <span className="font-mono text-[11px] text-emerald-300/85 shrink-0">
                              {term}
                            </span>
                          )}
                        </div>
                        {speechAvailable && (
                          <SpeechListenButton
                            compact
                            revealOnHover
                            isSpeaking={activeSpeechId === `card-${term}`}
                            isMuted={effectiveMuted}
                            tone="emerald"
                            targetLabel={item.title}
                            onToggle={() =>
                              toggleSpeech({
                                id: `card-${term}`,
                                blocks: [item.title, item.definition],
                                emotion: 'neutral',
                                persona: 'naia',
                              })
                            }
                          />
                        )}
                      </div>
                      <p className="text-xs text-slate-300/95 leading-relaxed">
                        {item.definition}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div
                    key={term}
                    className={`px-3.5 py-3 rounded-xl ${UI_SURFACES.cardMuted} flex items-center justify-between gap-3`}
                  >
                    <span className="font-mono text-xs text-slate-400 truncate">{term}</span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 shrink-0">
                      <Lock className="w-3 h-3" aria-hidden="true" />
                      <span>À découvrir</span>
                    </span>
                  </div>
                )
              )}
            </div>
          )}
        </div>
      </motion.div>

      {/* Large Illustration Zoom Overlay */}
      <AnimatePresence>
        {zoomedEntry && (
          <div
            key="glossary-zoom-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="glossary-zoom-title"
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6"
          >
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              onClick={(e) => {
                e.stopPropagation();
                setZoomedTerm(null);
              }}
              className="absolute inset-0 bg-[#04070c]/84"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 4 }}
              transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
              onClick={(e) => e.stopPropagation()}
              className={`${UI_SURFACES.modal} group relative z-10 rounded-2xl max-w-lg w-full px-6 pt-5 pb-6 flex flex-col items-center text-center`}
            >
              <div className="absolute top-3.5 right-3.5 flex items-center gap-1">
                {speechAvailable && (
                  <SpeechListenButton
                    compact
                    revealOnHover
                    isSpeaking={activeSpeechId === `zoom-${zoomedEntry.term}`}
                    isMuted={effectiveMuted}
                    tone="emerald"
                    targetLabel={zoomedEntry.item.title}
                    className="w-9 h-9 p-0 m-0 rounded-lg"
                    onToggle={() =>
                      toggleSpeech({
                        id: `zoom-${zoomedEntry.term}`,
                        blocks: [zoomedEntry.item.title, zoomedEntry.item.definition],
                        emotion: 'neutral',
                        persona: 'naia',
                      })
                    }
                  />
                )}
                <button
                  type="button"
                  onClick={() => setZoomedTerm(null)}
                  aria-label="Fermer l'aperçu agrandi"
                  className={UI_SURFACES.iconCloseButton}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {discoveredTermKeys.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => handleStepZoom(-1)}
                    aria-label="Terme précédent"
                    className={`${UI_SURFACES.iconCloseButton} absolute left-3 top-1/2 -translate-y-1/2`}
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepZoom(1)}
                    aria-label="Terme suivant"
                    className={`${UI_SURFACES.iconCloseButton} absolute right-3 top-1/2 -translate-y-1/2`}
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              {zoomedEntry.imageSrc && !failedImages[zoomedEntry.term] && (
                <div className="w-56 h-56 sm:w-72 sm:h-72 flex items-center justify-center my-1">
                  <motion.img
                    key={zoomedEntry.term}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
                    src={zoomedEntry.imageSrc}
                    alt={zoomedEntry.item.title}
                    width={640}
                    height={640}
                    decoding="async"
                    className="w-full h-full object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.68)]"
                  />
                </div>
              )}

              <div className="mt-2 max-w-md space-y-1.5 px-4">
                <div className="flex flex-wrap items-baseline justify-center gap-x-2.5 gap-y-0.5">
                  <h3
                    id="glossary-zoom-title"
                    className="text-base sm:text-lg font-semibold text-white leading-snug"
                  >
                    {zoomedEntry.item.title}
                  </h3>
                  {shouldShowGlossaryTermCode(zoomedEntry.term, zoomedEntry.item.title) && (
                    <span className="font-mono text-xs text-emerald-300/90">
                      {zoomedEntry.term}
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                  {zoomedEntry.item.definition}
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
