import { useState, useEffect, useCallback } from 'react';

export interface FullscreenElement {
  requestFullscreen?: () => Promise<void> | void;
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export interface FullscreenDocument {
  fullscreenEnabled?: boolean;
  webkitFullscreenEnabled?: boolean;
  fullscreenElement?: Element | null;
  webkitFullscreenElement?: Element | null;
  documentElement?: FullscreenElement | null;
  exitFullscreen?: () => Promise<void> | void;
  webkitExitFullscreen?: () => Promise<void> | void;
}

export function isFullscreenSupported(doc?: FullscreenDocument | null): boolean {
  if (!doc) return false;
  const hasStandard = Boolean(
    doc.fullscreenEnabled && typeof doc.documentElement?.requestFullscreen === 'function'
  );
  const hasWebkit = Boolean(
    doc.webkitFullscreenEnabled &&
      typeof doc.documentElement?.webkitRequestFullscreen === 'function'
  );
  return hasStandard || hasWebkit;
}

export function getFullscreenElement(doc?: FullscreenDocument | null): Element | null {
  if (!doc) return null;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

export async function toggleDocumentFullscreen(
  doc?: FullscreenDocument | null
): Promise<void> {
  if (!doc || !isFullscreenSupported(doc)) return;
  try {
    if (getFullscreenElement(doc)) {
      if (typeof doc.exitFullscreen === 'function') {
        await doc.exitFullscreen();
      } else if (typeof doc.webkitExitFullscreen === 'function') {
        await doc.webkitExitFullscreen();
      }
    } else if (typeof doc.documentElement?.requestFullscreen === 'function') {
      await doc.documentElement.requestFullscreen();
    } else if (typeof doc.documentElement?.webkitRequestFullscreen === 'function') {
      await doc.documentElement.webkitRequestFullscreen();
    }
  } catch {
    // Ignore rejected fullscreen promises (e.g. blocked by browser policy or already exited).
  }
}

export function useFullscreen() {
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const doc = document as Document & FullscreenDocument;
    setCanFullscreen(isFullscreenSupported(doc));
    const syncFullscreen = () => {
      setIsFullscreen(Boolean(getFullscreenElement(doc)));
    };
    syncFullscreen();
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (typeof document === 'undefined' || !canFullscreen) return;
    void toggleDocumentFullscreen(document as Document & FullscreenDocument);
  }, [canFullscreen]);

  return { isFullscreen, canFullscreen, toggleFullscreen };
}
