import React from 'react';
import { motion } from 'motion/react';
import { ChevronRight, FileText, GraduationCap, Sparkles, X } from 'lucide-react';
import { MODAL_BACKDROP_MOTION, MODAL_PANEL_MOTION } from '../utils/motion';
import { UI_SURFACES } from '../utils/uiTheme';

interface CreditsModalProps {
  isDevMode: boolean;
  onOpenTeacherKit: () => void;
  onOpenTeacherAccess: () => void;
  onClose: () => void;
}

const TEAM_MEMBERS = ['Christophe', 'Hervé', 'Nicolas'] as const;

export default function CreditsModal({
  isDevMode,
  onOpenTeacherKit,
  onOpenTeacherAccess,
  onClose,
}: CreditsModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="credits-modal-title"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
    >
      <motion.div
        aria-hidden="true"
        {...MODAL_BACKDROP_MOTION}
        onClick={onClose}
        className={`absolute inset-0 ${UI_SURFACES.modalBackdrop}`}
      />
      <motion.div
        {...MODAL_PANEL_MOTION}
        className={`relative z-10 ${UI_SURFACES.modal} rounded-2xl p-5 max-w-[420px] w-full`}
      >
        <div className="flex justify-between items-center gap-3 pb-3.5 mb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-cyan-400/[0.10] ring-1 ring-inset ring-cyan-400/20 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-cyan-300" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="credits-modal-title" className="text-sm font-semibold text-white truncate">
                Constellation Echo
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Protocole Hydra · Équipe projet
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Fermer la fenêtre crédits"
            onClick={onClose}
            className={UI_SURFACES.iconCloseButton}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <p className="text-xs text-slate-300 leading-relaxed">
            Escape game pédagogique sur l&apos;intelligence artificielle et la consommation d&apos;eau.
          </p>

          <div className={`${UI_SURFACES.card} rounded-xl divide-y divide-white/[0.07]`}>
            <div className="p-3.5">
              <p
                className="text-sm font-semibold text-white tracking-[-0.01em]"
                style={{ fontVariantLigatures: 'none' }}
              >
                David Trafial
              </p>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                Conception &amp; développement
              </p>
            </div>

            <div className="p-3.5">
              <p className="text-[13px] font-medium text-slate-200 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                {TEAM_MEMBERS.map((firstName, index) => (
                  <React.Fragment key={firstName}>
                    {index > 0 && (
                      <span className="text-slate-500" aria-hidden="true">·</span>
                    )}
                    <span>{firstName}</span>
                  </React.Fragment>
                ))}
              </p>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                Retours pédagogiques &amp; expérimentation en classe
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3.5 border-t border-white/[0.08]">
          <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-slate-400 mb-2">
            Espace enseignant
          </p>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTeacherKit();
              }}
              className={`w-full flex items-center justify-between gap-2 py-2.5 px-3.5 rounded-xl text-xs font-medium ${UI_SURFACES.subtleButton}`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <FileText className="w-3.5 h-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
                <span className="truncate">Kit enseignant</span>
              </span>
              <span className="flex items-center gap-1.5 shrink-0">
                <span className="hidden sm:inline text-[11px] font-normal text-slate-400">
                  Déroulé &amp; PDF
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTeacherAccess();
              }}
              className={`w-full flex items-center justify-between gap-2 py-2.5 px-3.5 rounded-xl text-xs font-medium ${UI_SURFACES.subtleButton}`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <GraduationCap className="w-3.5 h-3.5 text-indigo-300 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {isDevMode ? 'Mode enseignant actif' : 'Mode enseignant'}
                </span>
              </span>
              <span className="flex items-center gap-1.5 shrink-0">
                {isDevMode ? (
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-emerald-400/[0.12] text-emerald-300 border border-emerald-400/25">
                    Actif
                  </span>
                ) : (
                  <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.08] font-mono text-[10px] text-slate-400">
                    Alt+Shift+P
                  </kbd>
                )}
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              </span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
