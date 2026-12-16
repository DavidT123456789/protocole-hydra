import React from 'react';
import { AudioLines, Square } from 'lucide-react';
import type { NaiaEmotion } from '../utils/naiaTheme';

export type SpeechButtonTone = 'cyan' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'slate';

const EMOTION_TO_SPEECH_TONE: Record<NaiaEmotion, SpeechButtonTone> = {
  neutral: 'cyan',
  alert: 'amber',
  happy: 'emerald',
  thinking: 'indigo',
  sad: 'slate',
};

export function getSpeechToneForEmotion(emotion: NaiaEmotion = 'neutral'): SpeechButtonTone {
  return EMOTION_TO_SPEECH_TONE[emotion] ?? 'cyan';
}

const TONE_CLASSES: Record<
  SpeechButtonTone,
  { active: string; hover: string; focusRing: string }
> = {
  cyan: {
    active: 'text-cyan-300 bg-cyan-500/15',
    hover: 'hover:text-cyan-200',
    focusRing: 'focus-visible:ring-cyan-400/70',
  },
  emerald: {
    active: 'text-emerald-300 bg-emerald-500/15',
    hover: 'hover:text-emerald-200',
    focusRing: 'focus-visible:ring-emerald-400/70',
  },
  amber: {
    active: 'text-amber-300 bg-amber-500/15',
    hover: 'hover:text-amber-200',
    focusRing: 'focus-visible:ring-amber-400/70',
  },
  rose: {
    active: 'text-rose-300 bg-rose-500/15',
    hover: 'hover:text-rose-200',
    focusRing: 'focus-visible:ring-rose-400/70',
  },
  indigo: {
    active: 'text-indigo-300 bg-indigo-500/15',
    hover: 'hover:text-indigo-200',
    focusRing: 'focus-visible:ring-indigo-400/70',
  },
  slate: {
    active: 'text-slate-200 bg-slate-400/15',
    hover: 'hover:text-slate-200',
    focusRing: 'focus-visible:ring-slate-400/70',
  },
};

export interface SpeechListenButtonProps {
  isSpeaking: boolean;
  isMuted: boolean;
  onToggle: (e: React.MouseEvent<HTMLButtonElement>) => void;
  targetLabel?: string;
  tone?: SpeechButtonTone;
  compact?: boolean;
  revealOnHover?: boolean;
  className?: string;
}

export default function SpeechListenButton({
  isSpeaking,
  isMuted,
  onToggle,
  targetLabel,
  tone = 'cyan',
  compact = false,
  revealOnHover = false,
  className = '',
}: SpeechListenButtonProps) {
  const palette = TONE_CLASSES[tone];
  const listenLabel = targetLabel ? `Écouter ${targetLabel}` : 'Écouter';
  const mutedLabel = targetLabel
    ? `Son coupé : activez le son pour écouter ${targetLabel}`
    : 'Son coupé : activez le son pour écouter';
  const mutedTitle = targetLabel
    ? `Activez le son pour écouter ${targetLabel}`
    : 'Activez le son pour écouter';
  const revealClass = revealOnHover
    ? isSpeaking
      ? 'opacity-100'
      : 'opacity-70 sm:opacity-45 hover:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100'
    : '';

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle(e);
      }}
      aria-pressed={isSpeaking}
      aria-label={isMuted ? mutedLabel : isSpeaking ? 'Arrêter la lecture vocale' : listenLabel}
      title={isMuted ? mutedTitle : isSpeaking ? 'Arrêter la lecture' : listenLabel}
      className={`font-sans inline-flex items-center justify-center gap-1.5 ${
        compact ? 'p-1 -m-0.5' : 'px-1.5 py-0.5 -my-0.5'
      } rounded-md text-[11px] font-medium transition-[color,background-color,opacity] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 ${
        palette.focusRing
      } ${
        isMuted
          ? 'text-slate-500 hover:text-slate-400'
          : isSpeaking
          ? palette.active
          : `text-slate-400 ${palette.hover} hover:bg-white/[0.06]`
      } ${revealClass} ${className}`}
    >
      {isSpeaking ? (
        <Square className="w-2.5 h-2.5 fill-current shrink-0" />
      ) : (
        <AudioLines className="w-3.5 h-3.5 shrink-0" />
      )}
      {!compact && (
        <span className="hidden sm:inline">{isSpeaking ? 'Arrêter' : 'Écouter'}</span>
      )}
    </button>
  );
}
