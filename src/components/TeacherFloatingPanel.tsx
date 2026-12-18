import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FastForward,
  FileText,
  GraduationCap,
  Rewind,
} from 'lucide-react';
import { OUTRO_LEVEL } from '../constants';
import { EASE_IN_OUT, EASE_OUT_EXPO } from '../utils/motion';
import { UI_SURFACES } from '../utils/uiTheme';
import TeacherLevelSelect, { type CinematicPreviewId } from './TeacherLevelSelect';

interface TeacherFloatingPanelProps {
  level: number;
  immersiveRoom: boolean;
  devAnswers?: Record<number, string> | null;
  onSelectLevel: (level: number) => void;
  onPreloadLevel?: (targetLevel: number) => void;
  onPreviewInterlude?: (cinematicId: CinematicPreviewId) => void;
  onPrevLevel: () => void;
  onNextLevel: () => void;
  nextStepLabel?: string;
  nextStepAriaLabel?: string;
  onOpenTeacherKit?: () => void;
}

export default function TeacherFloatingPanel({
  level,
  immersiveRoom,
  devAnswers,
  onSelectLevel,
  onPreloadLevel,
  onPreviewInterlude,
  onPrevLevel,
  onNextLevel,
  nextStepLabel = 'Niveau suivant',
  nextStepAriaLabel = 'Passer au niveau suivant',
  onOpenTeacherKit,
}: TeacherFloatingPanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);

  useEffect(() => {
    setShowAnswer(false);
  }, [level]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.24, ease: EASE_OUT_EXPO } }}
      exit={{ opacity: 0, y: 12, scale: 0.95, transition: { duration: 0.16, ease: EASE_IN_OUT } }}
      className={`fixed right-4 z-[60] flex flex-col items-end gap-2 font-sans ${
        immersiveRoom ? 'bottom-20' : 'bottom-3'
      }`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isCollapsed ? (
          <motion.button
            key="prof-collapsed"
            type="button"
            initial={{ opacity: 0, scale: 0.9, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: 0.2, ease: EASE_OUT_EXPO } }}
            exit={{ opacity: 0, scale: 0.92, y: 4, transition: { duration: 0.13, ease: EASE_IN_OUT } }}
            onClick={() => setIsCollapsed(false)}
            className={
              level === 0
                ? 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-slate-300/75 hover:text-white hover:bg-white/[0.08] text-xs font-medium transition-colors cursor-pointer origin-bottom-right drop-shadow-[0_1px_8px_rgba(0,0,0,0.9)]'
                : 'flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0c1018]/65 backdrop-blur-md border border-white/[0.10] hover:border-white/20 text-slate-200 hover:text-white text-xs font-medium transition-colors cursor-pointer origin-bottom-right'
            }
            title="Déplier le menu enseignant"
          >
            <GraduationCap className="w-3.5 h-3.5 text-indigo-300 shrink-0" aria-hidden="true" />
            <span>Menu enseignant</span>
            <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </motion.button>
        ) : (
          <motion.div
            key="prof-expanded"
            initial={{ opacity: 0, scale: 0.94, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: 0.24, ease: EASE_OUT_EXPO } }}
            exit={{ opacity: 0, scale: 0.94, y: 8, transition: { duration: 0.15, ease: EASE_IN_OUT } }}
            className="flex flex-col items-end gap-2 origin-bottom-right"
          >
            {/* Answer Card (Hidden by default to prevent spoilers on classroom projector) */}
            <AnimatePresence>
              {devAnswers?.[level] && showAnswer && (
                <motion.div
                  key={`dev-answer-${level}`}
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.22, ease: EASE_OUT_EXPO } }}
                  exit={{ opacity: 0, y: 6, scale: 0.96, transition: { duration: 0.14, ease: EASE_IN_OUT } }}
                  className={`p-3 ${UI_SURFACES.popover} rounded-2xl flex flex-col gap-2 w-64`}
                >
                  <div className="text-[11px] font-medium text-slate-400">Réponse attendue</div>
                  <div className="text-xs font-mono font-medium text-emerald-200 bg-emerald-400/[0.08] py-2 px-2.5 rounded-xl ring-1 ring-inset ring-emerald-400/20 whitespace-pre-line leading-relaxed">
                    {devAnswers[level]}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Main Card: Menu Enseignant (blurred backdrop as sibling layer so TeacherLevelSelect dropdown keeps its own backdrop-blur) */}
            <div className="relative p-3 rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.85)] flex flex-col gap-2 w-64">
              <div
                aria-hidden="true"
                className={`absolute inset-0 -z-10 rounded-2xl ${UI_SURFACES.popover} pointer-events-none`}
              />
              <div className="flex justify-between items-center border-b border-white/[0.07] pb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200">
                  <GraduationCap className="w-3.5 h-3.5 text-indigo-300/90 shrink-0" aria-hidden="true" />
                  <span>Menu enseignant</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsCollapsed(true)}
                  className="text-slate-400 hover:text-white hover:bg-white/[0.06] p-1 rounded-lg transition-colors cursor-pointer"
                  title="Réduire le menu enseignant"
                  aria-label="Réduire le menu enseignant"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
              <TeacherLevelSelect
                level={level}
                onSelectLevel={onSelectLevel}
                onPreviewInterlude={onPreviewInterlude}
                onHoverLevel={onPreloadLevel}
              />
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={onPrevLevel}
                  disabled={level <= 0}
                  className={`flex items-center justify-center w-9 h-9 rounded-xl border transition-colors shrink-0 ${
                    level <= 0
                      ? 'bg-white/[0.02] text-slate-600 border-white/[0.06] cursor-not-allowed'
                      : UI_SURFACES.subtleButton
                  }`}
                  title="Niveau précédent"
                  aria-label="Niveau précédent"
                >
                  <Rewind className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onNextLevel}
                  disabled={level >= OUTRO_LEVEL}
                  className={`flex items-center justify-center flex-1 gap-1.5 h-9 rounded-xl border text-xs font-medium transition-colors ${
                    level >= OUTRO_LEVEL
                      ? 'bg-white/[0.02] text-slate-600 border-white/[0.06] cursor-not-allowed'
                      : 'bg-indigo-400/[0.12] hover:bg-indigo-400/[0.2] text-indigo-100 border-indigo-400/25 cursor-pointer'
                  }`}
                  title={nextStepAriaLabel}
                  aria-label={nextStepAriaLabel}
                >
                  <span>{nextStepLabel}</span>
                  <FastForward className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>

              {devAnswers?.[level] && (
                <button
                  type="button"
                  onClick={() => setShowAnswer((prev) => !prev)}
                  className={`flex items-center justify-center gap-2 w-full h-9 px-3 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                    showAnswer
                      ? 'bg-emerald-400/[0.10] border border-emerald-400/25 text-emerald-200 hover:bg-emerald-400/[0.16]'
                      : UI_SURFACES.subtleButton
                  }`}
                  aria-expanded={showAnswer}
                >
                  {showAnswer ? (
                    <EyeOff className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Eye className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                  <span>{showAnswer ? 'Masquer la réponse' : 'Voir la réponse'}</span>
                </button>
              )}

              {onOpenTeacherKit && (
                <button
                  type="button"
                  onClick={onOpenTeacherKit}
                  className={`flex items-center justify-center gap-2 w-full h-9 px-3 rounded-xl text-xs font-medium ${UI_SURFACES.subtleButton}`}
                  title="Ouvrir la fiche pédagogique (déroulé, programmes, débat)"
                >
                  <FileText className="w-3.5 h-3.5 text-indigo-300/90 shrink-0" />
                  <span>Kit enseignant</span>
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
