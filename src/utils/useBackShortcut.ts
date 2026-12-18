import { useEffect, useRef } from 'react';
import {
  registerBackShortcut,
  type BackShortcutHandler,
} from './keyboardShortcuts';

export function useBackShortcut(
  handler: BackShortcutHandler,
  enabled: boolean,
  priority: number
): void {
  const handlerRef = useRef<BackShortcutHandler>(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!enabled) return;
    return registerBackShortcut(() => handlerRef.current(), priority);
  }, [enabled, priority]);
}
