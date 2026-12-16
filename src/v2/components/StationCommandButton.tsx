import React, { useEffect, useRef } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { UI_BUTTONS } from '../../utils/uiTheme';

export type StationCommandTone = 'cyan' | 'amber' | 'sky' | 'emerald';

interface StationCommandButtonProps {
  label: string;
  tone: StationCommandTone;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  disabled?: boolean;
  isError?: boolean;
  solved?: boolean;
  hotkeyEnter?: boolean;
  type?: 'button' | 'submit';
  onClick?: () => void;
  className?: string;
  /** @deprecated Conservé pour compatibilité ; les badges/sous-libellés/raccourcis visuels sont volontairement masqués. */
  sublabel?: string;
  /** @deprecated Conservé pour compatibilité ; volontairement masqué pour éviter la redondance visuelle. */
  metaBadge?: string;
  /** @deprecated Conservé pour compatibilité ; la touche Entrée reste gérée silencieusement via hotkeyEnter. */
  showEnterKey?: boolean;
}

const TONE_STYLES: Record<StationCommandTone, string> = {
  cyan: UI_BUTTONS.cyan,
  sky: UI_BUTTONS.sky,
  amber: UI_BUTTONS.amber,
  emerald: UI_BUTTONS.primary,
};

const INTERACTIVE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A']);

export default function StationCommandButton({
  label,
  tone,
  icon,
  iconPosition,
  disabled = false,
  isError = false,
  solved = false,
  hotkeyEnter = false,
  type = 'button',
  onClick,
  className = '',
}: StationCommandButtonProps) {
  const resolvedIconPosition = iconPosition ?? (tone === 'emerald' ? 'right' : 'left');
  const onClickRef = useRef(onClick);
  onClickRef.current = onClick;

  const isActive = !disabled && !isError && !solved;

  useEffect(() => {
    if (!hotkeyEnter || !isActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key !== 'Enter' ||
        e.repeat ||
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey
      ) {
        return;
      }

      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl &&
        (INTERACTIVE_TAGS.has(activeEl.tagName) || activeEl.isContentEditable)
      ) {
        return;
      }

      const openModals = document.querySelectorAll('[role="dialog"][aria-modal="true"]').length;
      if (openModals > 1) {
        return;
      }

      e.preventDefault();
      onClickRef.current?.();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hotkeyEnter, isActive]);

  if (solved) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`w-full h-9.5 sm:h-9 px-3.5 rounded-lg text-[13px] font-sans font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none bg-emerald-500/15 border border-emerald-400/45 text-emerald-200 ${className}`.trim()}
      >
        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" aria-hidden="true" />
        <span className="truncate">{label}</span>
      </div>
    );
  }

  const surfaceClass = isError
    ? UI_BUTTONS.error
    : disabled
    ? UI_BUTTONS.disabled
    : TONE_STYLES[tone];

  return (
    <button
      type={type}
      disabled={disabled || isError}
      onClick={onClick}
      className={`${UI_BUTTONS.base} w-full h-9.5 sm:h-9 px-3.5 text-[13px] relative overflow-hidden ${surfaceClass} ${className}`.trim()}
    >
      {icon && resolvedIconPosition === 'left' && icon}
      <span className="truncate">{label}</span>
      {icon && resolvedIconPosition === 'right' && icon}
    </button>
  );
}

