import React from 'react';
import { UI_BUTTONS } from '../utils/uiTheme';

interface ActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'danger' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isError?: boolean;
  fullWidth?: boolean;
}

export default function ActionButton({
  variant = 'primary',
  size = 'lg',
  isError = false,
  fullWidth = false,
  disabled,
  type = 'button',
  className = '',
  children,
  ...props
}: ActionButtonProps) {
  const sizeClasses =
    size === 'sm'
      ? 'h-8 px-3 text-xs'
      : size === 'md'
      ? 'h-9.5 sm:h-9 px-4 text-[13px]'
      : 'h-10 px-5 text-sm';

  const stateClasses = isError
    ? UI_BUTTONS.error
    : disabled
    ? UI_BUTTONS.disabled
    : variant === 'danger'
    ? UI_BUTTONS.danger
    : variant === 'secondary'
    ? UI_BUTTONS.secondary
    : variant === 'ghost'
    ? UI_BUTTONS.ghost
    : UI_BUTTONS.primary;

  return (
    <button
      type={type}
      disabled={disabled || isError}
      className={`${UI_BUTTONS.base} ${sizeClasses} ${
        fullWidth ? 'w-full' : ''
      } ${stateClasses} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}

