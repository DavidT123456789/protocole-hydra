export interface BackShortcutEventLike {
  key: string;
  repeat?: boolean;
  defaultPrevented?: boolean;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  isComposing?: boolean;
  target?: EventTarget | null;
}

interface EditableElementLike {
  tagName?: string;
  type?: string;
  isContentEditable?: boolean;
  getAttribute?: (name: string) => string | null;
  closest?: (selector: string) => unknown;
}

export const NON_TEXT_INPUT_TYPES = new Set([
  'range',
  'checkbox',
  'radio',
  'button',
  'submit',
  'reset',
  'file',
  'color',
  'image',
  'hidden',
]);

export const BACK_PRIORITY = {
  PAGE: 10,
  POPOVER: 20,
  STATION: 30,
  STATION_POPOVER: 40,
  SHOWCASE: 50,
  VAULT: 60,
  HINT: 65,
  GLOSSARY: 70,
  CREDITS_MODAL: 72,
  DEV_MODAL: 75,
  TEACHER_KIT: 80,
  ZOOM_OVERLAY: 90,
} as const;

export type BackShortcutHandler = () => boolean | void;

interface BackShortcutEntry {
  id: number;
  priority: number;
  order: number;
  handler: BackShortcutHandler;
}

export interface BackShortcutStack {
  register: (handler: BackShortcutHandler, priority: number) => () => void;
  dispatch: () => boolean;
  size: () => number;
}

export function isEditableEventTarget(
  target: EventTarget | null | undefined
): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as EditableElementLike;
  const tagName = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';

  if (tagName === 'TEXTAREA' || tagName === 'SELECT') {
    return true;
  }

  if (tagName === 'INPUT') {
    const inputType = typeof el.type === 'string' ? el.type.toLowerCase() : 'text';
    return !NON_TEXT_INPUT_TYPES.has(inputType);
  }

  if (el.isContentEditable === true) {
    return true;
  }

  const contentEditableAttr = el.getAttribute?.('contenteditable');
  if (contentEditableAttr === '' || contentEditableAttr === 'true') {
    return true;
  }

  if (el.closest?.('[contenteditable="true"], [contenteditable=""]')) {
    return true;
  }

  return false;
}

export function isBackShortcutKey(
  e: BackShortcutEventLike,
  activeElement?: EventTarget | null
): boolean {
  if (e.key !== 'Backspace' && e.key !== 'Delete') {
    return false;
  }

  if (
    e.defaultPrevented ||
    e.repeat ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey ||
    e.isComposing
  ) {
    return false;
  }

  if (isEditableEventTarget(e.target)) {
    return false;
  }

  const active =
    activeElement !== undefined
      ? activeElement
      : typeof document !== 'undefined'
        ? document.activeElement
        : null;

  if (isEditableEventTarget(active)) {
    return false;
  }

  return true;
}

export function createBackShortcutStack(): BackShortcutStack {
  let nextId = 1;
  let nextOrder = 1;
  const entries = new Map<number, BackShortcutEntry>();

  return {
    register(handler: BackShortcutHandler, priority: number): () => void {
      const id = nextId;
      nextId += 1;
      const order = nextOrder;
      nextOrder += 1;
      entries.set(id, { id, priority, order, handler });

      let active = true;
      return () => {
        if (!active) return;
        active = false;
        entries.delete(id);
      };
    },
    dispatch(): boolean {
      const snapshot = Array.from(entries.values()).sort((a, b) => {
        if (b.priority !== a.priority) return b.priority - a.priority;
        return b.order - a.order;
      });

      for (const entry of snapshot) {
        if (!entries.has(entry.id)) continue;
        if (entry.handler() !== false) {
          return true;
        }
      }
      return false;
    },
    size(): number {
      return entries.size;
    },
  };
}

const globalBackShortcutStack = createBackShortcutStack();

function handleGlobalBackKeyDown(e: KeyboardEvent): void {
  if (!isBackShortcutKey(e)) return;
  if (globalBackShortcutStack.dispatch()) {
    e.preventDefault();
    e.stopPropagation();
  }
}

export function registerBackShortcut(
  handler: BackShortcutHandler,
  priority: number
): () => void {
  const wasEmpty = globalBackShortcutStack.size() === 0;
  const unregister = globalBackShortcutStack.register(handler, priority);

  if (wasEmpty && typeof window !== 'undefined') {
    window.addEventListener('keydown', handleGlobalBackKeyDown);
  }

  return () => {
    unregister();
    if (globalBackShortcutStack.size() === 0 && typeof window !== 'undefined') {
      window.removeEventListener('keydown', handleGlobalBackKeyDown);
    }
  };
}
