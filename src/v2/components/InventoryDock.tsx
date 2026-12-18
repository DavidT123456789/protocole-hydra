import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  ScanSearch,
  KeyRound,
  FileText,
  Compass,
  Lock,
  Check,
  X,
} from 'lucide-react';

const SONDE_SPRITE_URL = '/v2/items/sonde-scanner.webp';
import type { ActId } from '../../constants';
import type { InventoryItem, PlayableLevel } from '../types';
import { soundManager } from '../../utils/soundManager';
import { SPRING_SNAPPY } from '../../utils/motion';
import { UI_SURFACES, getActMaterialTheme } from '../../utils/uiTheme';
import { BACK_PRIORITY } from '../../utils/keyboardShortcuts';
import { useBackShortcut } from '../../utils/useBackShortcut';
import { computeViewportClampedTooltip } from '../utils/tooltipPosition';
import {
  resolveInventoryItemStatus,
  type InventoryItemLifecycleStatus,
} from '../utils/stationItemUsage';
import ItemInspectionShowcase from './ItemInspectionShowcase';

interface SlotPortalTooltipProps {
  item: InventoryItem | null;
  status: InventoryItemLifecycleStatus;
  isScanned?: boolean;
  scannerCostPoints?: number;
  canAffordScanner?: boolean;
  slotButtonRefs: React.RefObject<Record<string, HTMLButtonElement | null>>;
  preferredPlacement?: 'top' | 'bottom';
}

function SlotPortalTooltip({
  item,
  status,
  isScanned = false,
  scannerCostPoints = 0,
  canAffordScanner = true,
  slotButtonRefs,
  preferredPlacement = 'top',
}: SlotPortalTooltipProps) {
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; ready: boolean }>({
    top: 0,
    left: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    if (!item) {
      setPos((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }

    const update = () => {
      const triggerEl = slotButtonRefs.current[item.id];
      if (!triggerEl) return;

      const tooltipEl = tooltipRef.current;
      const width = tooltipEl?.offsetWidth || 224;
      const height = tooltipEl?.offsetHeight || 72;

      const next = computeViewportClampedTooltip(
        triggerEl.getBoundingClientRect(),
        { width, height },
        { width: window.innerWidth, height: window.innerHeight },
        {
          preferredPlacement,
          gap: 10,
          margin: 12,
        }
      );

      setPos((prev) =>
        prev.ready && prev.top === next.top && prev.left === next.left
          ? prev
          : { top: next.top, left: next.left, ready: true }
      );
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, { passive: true, capture: true });
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, { capture: true });
    };
  }, [item, status, slotButtonRefs, preferredPlacement]);

  if (typeof document === 'undefined') return null;

  const isCollected = status !== 'uncollected';
  const isKeyReady = status === 'key-ready';
  const isClueActive = status === 'clue-active';

  const kickerLabel = isKeyReady
    ? 'Objet clé · Prêt'
    : isClueActive
    ? 'Utile pour cette énigme'
    : item?.kind === 'key'
    ? 'Objet clé'
    : item?.kind === 'lore'
    ? 'Archive'
    : 'Indice';

  return createPortal(
    <AnimatePresence>
      {item && (
        <motion.div
          key="slot-portal-tooltip"
          ref={tooltipRef}
          role="tooltip"
          initial={{ opacity: 0, y: 4, scale: 0.96 }}
          animate={{ opacity: pos.ready ? 1 : 0, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 4, scale: 0.96 }}
          transition={{ duration: 0.14 }}
          style={{
            position: 'fixed',
            top: pos.top,
            left: pos.left,
            zIndex: 90,
          }}
          className={`pointer-events-none w-56 max-w-[calc(100vw-1.5rem)] px-3 py-2 rounded-xl bg-[#0e121a]/92 bd-chassis border text-left ${
            isCollected
              ? isKeyReady
                ? 'border-amber-300/55'
                : 'border-white/20'
              : isScanned
              ? 'border-cyan-400/55'
              : 'border-white/20'
          }`}
        >
          {isCollected ? (
            <>
              <span
                className={`block text-[11px] font-medium mb-0.5 ${
                  isKeyReady
                    ? 'text-amber-300/95'
                    : isClueActive
                    ? 'text-slate-200'
                    : 'text-slate-400'
                }`}
              >
                {kickerLabel}
              </span>
              <span className="block text-xs font-semibold text-white leading-snug">
                {item.name}
              </span>
            </>
          ) : isScanned ? (
            <>
              <span className="block text-[11px] font-medium text-cyan-300 mb-0.5">
                Localisé par la Sonde · Cliquer pour revoir
              </span>
              <span className="block text-xs text-slate-200 leading-snug">
                {item.searchClue}
              </span>
            </>
          ) : (
            <>
              <span className="block text-[11px] font-medium text-slate-300 mb-0.5">
                Élément à trouver
              </span>
              <span className="block text-xs text-slate-400 leading-snug">
                {scannerCostPoints > 0 && !canAffordScanner
                  ? `Observez attentivement la salle (ou débloquez la Sonde dès ${scannerCostPoints} pts).`
                  : 'Observez la salle ou utilisez la Sonde pour le localiser.'}
              </span>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

interface ScannerPortalTooltipProps {
  visible: boolean;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  scannerActive: boolean;
  scannerCostPoints: number;
  canAffordScanner: boolean;
  allItemsCollected: boolean;
  remainingUnscannedClues: number;
  preferredPlacement?: 'top' | 'bottom';
}

function ScannerPortalTooltip({
  visible,
  triggerRef,
  scannerActive,
  scannerCostPoints,
  canAffordScanner,
  allItemsCollected,
  remainingUnscannedClues,
  preferredPlacement = 'top',
}: ScannerPortalTooltipProps) {
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; ready: boolean }>({
    top: 0,
    left: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    if (!visible) {
      setPos((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }

    const update = () => {
      const triggerEl = triggerRef.current;
      if (!triggerEl) return;
      const tooltipEl = tooltipRef.current;
      const width = tooltipEl?.offsetWidth || 224;
      const height = tooltipEl?.offsetHeight || 58;

      const next = computeViewportClampedTooltip(
        triggerEl.getBoundingClientRect(),
        { width, height },
        { width: window.innerWidth, height: window.innerHeight },
        { preferredPlacement, gap: 10, margin: 12 }
      );
      setPos((prev) =>
        prev.ready && prev.top === next.top && prev.left === next.left
          ? prev
          : { top: next.top, left: next.left, ready: true }
      );
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, { passive: true, capture: true });
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, { capture: true });
    };
  }, [visible, triggerRef, preferredPlacement]);

  if (typeof document === 'undefined') return null;

  const isPaid = scannerCostPoints > 0;

  return createPortal(
    <AnimatePresence>
      {visible && (
        <motion.div
          key="scanner-portal-tooltip"
          ref={tooltipRef}
          role="tooltip"
          initial={{ opacity: 0, y: 4, scale: 0.96 }}
          animate={{ opacity: pos.ready ? 1 : 0, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 4, scale: 0.96 }}
          transition={{ duration: 0.14 }}
          style={{
            position: 'fixed',
            top: pos.top,
            left: pos.left,
            zIndex: 90,
          }}
          className={`pointer-events-none w-56 max-w-[calc(100vw-1.5rem)] px-3 py-2 rounded-xl bg-[#0e121a]/88 bd-chassis border text-left ${
            allItemsCollected ? 'border-emerald-400/45' : 'border-cyan-400/40'
          }`}
        >
          <span
            className={`block text-[11px] font-medium mb-0.5 ${
              allItemsCollected ? 'text-emerald-300' : 'text-cyan-300'
            }`}
          >
            {allItemsCollected
              ? 'Fouille terminée'
              : !scannerActive && !isPaid && remainingUnscannedClues === 0
              ? 'Éléments déjà localisés'
              : 'Sonde de localisation'}
          </span>
          <span className="block text-xs text-slate-200 leading-snug">
            {allItemsCollected ? (
              'Tous les éléments de cette salle ont été trouvés.'
            ) : scannerActive ? (
              'Impulsion radar en cours…'
            ) : isPaid ? (
              canAffordScanner ? (
                <>
                  Repérer 1 élément caché ·{' '}
                  <span className="text-amber-300 font-semibold font-mono tabular-nums">
                    {scannerCostPoints} pts
                  </span>
                </>
              ) : (
                <>
                  Débloquée à{' '}
                  <span className="text-amber-300 font-semibold font-mono tabular-nums">
                    {scannerCostPoints} pts
                  </span>
                </>
              )
            ) : remainingUnscannedClues === 0 ? (
              'Cliquer pour revoir un emplacement · Gratuit'
            ) : (
              'Repérer 1 élément caché · Gratuit'
            )}
          </span>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

interface ScannerActivationPopoverProps {
  open: boolean;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  remainingClues: number;
  scannerCostPoints: number;
  canAffordScanner: boolean;
  preferredPlacement?: 'top' | 'bottom';
  onConfirm: () => void;
  onClose: () => void;
}

function ScannerActivationPopover({
  open,
  triggerRef,
  remainingClues,
  scannerCostPoints,
  canAffordScanner,
  preferredPlacement = 'top',
  onConfirm,
  onClose,
}: ScannerActivationPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; ready: boolean }>({
    top: 0,
    left: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    if (!open) {
      setPos((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }

    const update = () => {
      const triggerEl = triggerRef.current;
      if (!triggerEl) return;
      const popEl = popoverRef.current;
      const width = popEl?.offsetWidth || 288;
      const height = popEl?.offsetHeight || 168;

      const next = computeViewportClampedTooltip(
        triggerEl.getBoundingClientRect(),
        { width, height },
        { width: window.innerWidth, height: window.innerHeight },
        { preferredPlacement, gap: 12, margin: 12 }
      );
      setPos((prev) =>
        prev.ready && prev.top === next.top && prev.left === next.left
          ? prev
          : { top: next.top, left: next.left, ready: true }
      );
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, { passive: true, capture: true });
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, { capture: true });
    };
  }, [open, triggerRef, preferredPlacement]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      onClose();
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open, onClose, triggerRef]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="scanner-activation-popover"
          ref={popoverRef}
          role="dialog"
          aria-label="Sonde de localisation"
          initial={{ opacity: 0, y: 6, scale: 0.96 }}
          animate={{ opacity: pos.ready ? 1 : 0, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6, scale: 0.96 }}
          transition={{ duration: 0.16 }}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: pos.top,
            left: pos.left,
            zIndex: 95,
          }}
          className={`w-72 max-w-[calc(100vw-1.5rem)] p-3.5 rounded-xl text-left space-y-3 ${UI_SURFACES.popover}`}
        >
          <div className="flex items-start gap-2.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-b from-cyan-400/18 to-slate-900/80 border border-cyan-400/30 flex items-center justify-center shrink-0">
              <img
                src={SONDE_SPRITE_URL}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-9 h-9 object-contain drop-shadow-[0_3px_8px_rgba(34,211,238,0.35)] select-none pointer-events-none"
              />
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-white leading-tight">
                Sonde de localisation
              </span>
              <span className="block text-[11px] font-mono text-cyan-300/90 mt-0.5">
                {remainingClues} élément{remainingClues > 1 ? 's' : ''} encore caché{remainingClues > 1 ? 's' : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            {canAffordScanner
              ? "Émet une impulsion ciblée pour repérer un élément manquant dans la salle (halo actif jusqu'au ramassage)."
              : `Il faut ${scannerCostPoints} pts pour alimenter la sonde. Résolvez une première énigme ou découvrez des termes techniques pour la débloquer.`}
          </p>

          <button
            type="button"
            disabled={!canAffordScanner}
            onClick={() => {
              if (!canAffordScanner) return;
              onConfirm();
            }}
            data-testid="room-scanner-confirm-btn"
            className={`w-full h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-between gap-2 transition-colors ${
              canAffordScanner
                ? 'bg-cyan-500/20 hover:bg-cyan-500/30 border-cyan-300/50 text-cyan-100 cursor-pointer'
                : 'bg-white/[0.04] border-white/10 text-slate-400 cursor-not-allowed'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {canAffordScanner ? (
                <ScanSearch className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Lock className="w-3.5 h-3.5 shrink-0 text-amber-300/80" />
              )}
              <span>{canAffordScanner ? 'Activer la sonde' : 'Sonde verrouillée'}</span>
            </span>
            <span
              className={`font-mono text-[11px] tabular-nums ${
                canAffordScanner ? 'text-amber-300' : 'text-amber-300/80'
              }`}
            >
              {canAffordScanner ? `-${scannerCostPoints} pts` : `${scannerCostPoints} pts requis`}
            </span>
          </button>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

interface InventoryDockProps {
  items: InventoryItem[];
  collectedItems: string[];
  /** IDs des objets déjà localisés par la Sonde dans cette salle (ne seront pas refacturés) */
  scannedItemIds?: string[];
  /** IDs des objets clés déjà utilisés pour déverrouiller un poste */
  usedItemIds?: string[];
  /** Niveau actif dans la salle pour distinguer indices actifs vs exploités */
  currentLevel?: PlayableLevel;
  /** True lorsque la salle est entièrement stabilisée */
  roomCompleted?: boolean;
  /** Items actuellement en vol vers le HUD (gardent leur silhouette jusqu'à l'atterrissage) */
  inFlightItemIds?: string[];
  /** ID de l'item qui vient tout juste d'atterrir (déclenche le rebond + halo) */
  justLandedId?: string | null;
  scannerActive: boolean;
  /** Coût en points du prochain scan ciblé (25 pts tant qu'il reste des éléments cachés, 0 sinon) */
  scannerCostPoints?: number;
  /** False lorsque le joueur n'a pas assez de points pour payer le scan */
  canAffordScanner?: boolean;
  /** Contrôle optionnel de l'ouverture du panneau de la Sonde (ex. raccourci clavier S) */
  scannerPopoverOpen?: boolean;
  onScannerPopoverOpenChange?: (open: boolean) => void;
  onTriggerScanner: () => void;
  /** Relance gratuitement le halo visuel sur un élément déjà scanné */
  onPingScannedItem?: (item: InventoryItem) => void;
  newlyCollectedId?: string | null;
  onInspectCollected?: (itemId: string) => void;
  /** Ouvre la modale unifiée d'inspection flottante côté parent */
  onInspectItem?: (item: InventoryItem) => void;
  /** Permet au parent de récupérer la position exacte d'un slot pour l'animation d'envol */
  slotRefsMap?: React.RefObject<Record<string, HTMLButtonElement | null>>;
  tooltipPlacement?: 'top' | 'bottom';
  /** Acte courant pour assortir le filet métallique de la réglette aux matériaux de la salle */
  actId?: ActId;
}

export default function InventoryDock({
  items,
  collectedItems,
  scannedItemIds = [],
  usedItemIds = [],
  currentLevel = 1,
  roomCompleted = false,
  inFlightItemIds = [],
  justLandedId = null,
  scannerActive,
  scannerCostPoints = 0,
  canAffordScanner = true,
  scannerPopoverOpen: controlledPopoverOpen,
  onScannerPopoverOpenChange,
  onTriggerScanner,
  onPingScannedItem,
  newlyCollectedId = null,
  onInspectCollected,
  onInspectItem,
  slotRefsMap,
  tooltipPlacement = 'top',
  actId,
}: InventoryDockProps) {
  const actTheme = getActMaterialTheme(actId);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [localInspectedItem, setLocalInspectedItem] = useState<InventoryItem | null>(null);
  const [hoveredSlotId, setHoveredSlotId] = useState<string | null>(null);
  const [pinnedClueId, setPinnedClueId] = useState<string | null>(null);
  const [scannerHovered, setScannerHovered] = useState(false);
  const [localScannerPopoverOpen, setLocalScannerPopoverOpen] = useState(false);
  const dockRef = useRef<HTMLDivElement>(null);
  const scannerBtnRef = useRef<HTMLButtonElement>(null);
  const localSlotButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const scannerPopoverOpen =
    controlledPopoverOpen !== undefined
      ? controlledPopoverOpen
      : localScannerPopoverOpen;
  const setScannerPopoverOpen = (
    next: boolean | ((prev: boolean) => boolean)
  ) => {
    const resolved =
      typeof next === 'function' ? next(scannerPopoverOpen) : next;
    if (controlledPopoverOpen === undefined) {
      setLocalScannerPopoverOpen(resolved);
    }
    onScannerPopoverOpenChange?.(resolved);
  };

  const activeTooltipId = hoveredSlotId ?? pinnedClueId;
  const activeTooltipItem = activeTooltipId
    ? items.find((i) => i.id === activeTooltipId) ?? null
    : null;
  const activeTooltipCollected = activeTooltipItem
    ? collectedItems.includes(activeTooltipItem.id) &&
      !inFlightItemIds.includes(activeTooltipItem.id)
    : false;
  const activeTooltipScanned = activeTooltipItem
    ? !activeTooltipCollected && scannedItemIds.includes(activeTooltipItem.id)
    : false;
  const activeTooltipStatus: InventoryItemLifecycleStatus = activeTooltipItem
    ? resolveInventoryItemStatus({
        item: activeTooltipItem,
        isCollected: activeTooltipCollected,
        usedItemIds,
        currentLevel,
        roomCompleted,
      })
    : 'uncollected';

  useEffect(() => {
    if (!pinnedClueId) return;
    const handleOutside = (e: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setPinnedClueId(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinnedClueId(null);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [pinnedClueId]);

  useBackShortcut(
    () => setPinnedClueId(null),
    Boolean(pinnedClueId),
    BACK_PRIORITY.POPOVER
  );

  useEffect(() => {
    if (scannerActive || scannerCostPoints <= 0) {
      if (controlledPopoverOpen === undefined) {
        setLocalScannerPopoverOpen(false);
      }
      onScannerPopoverOpenChange?.(false);
    }
  }, [scannerActive, scannerCostPoints, controlledPopoverOpen, onScannerPopoverOpenChange]);

  const registerSlotRef = (id: string, el: HTMLButtonElement | null) => {
    localSlotButtonRefs.current[id] = el;
    if (slotRefsMap?.current) {
      slotRefsMap.current[id] = el;
    }
  };

  return (
    <>
      <div
        ref={dockRef}
        onClick={(e) => e.stopPropagation()}
        role="region"
        aria-label={`Inventaire d'exploration (${collectedItems.length} sur ${items.length}) et scanner`}
        className={`inline-flex items-center gap-1.5 px-2 py-1.5 rounded-2xl bd-hud-plate border ${actTheme.dockBorderClass} max-w-full`}
      >
        <div className="flex items-center gap-1.5">
          {items.map((item) => {
            const isInFlight = inFlightItemIds.includes(item.id);
            const isCollected = collectedItems.includes(item.id) && !isInFlight;
            const status = resolveInventoryItemStatus({
              item,
              isCollected,
              usedItemIds,
              currentLevel,
              roomCompleted,
            });
            const isUsedOrResolved =
              status === 'key-used' || status === 'clue-resolved';
            const isClueActive = status === 'clue-active';
            const isJustLanded = justLandedId === item.id;
            const isNew =
              newlyCollectedId === item.id && isCollected && !isUsedOrResolved;
            const isKey = item.kind === 'key';
            const ItemIcon =
              item.kind === 'key'
                ? KeyRound
                : item.kind === 'lore'
                ? Compass
                : FileText;

            return (
              <motion.button
                key={item.id}
                ref={(el) => registerSlotRef(item.id, el)}
                type="button"
                animate={
                  isJustLanded && !prefersReducedMotion
                    ? { scale: [1, 1.09, 1] }
                    : { scale: 1 }
                }
                transition={
                  isJustLanded
                    ? { duration: 0.28, times: [0, 0.35, 1], ease: ['easeOut', 'easeInOut'] }
                    : SPRING_SNAPPY
                }
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'touch') setHoveredSlotId(item.id);
                }}
                onPointerLeave={() => {
                  if (hoveredSlotId === item.id) setHoveredSlotId(null);
                }}
                onFocus={(e) => {
                  try {
                    if (e.currentTarget.matches(':focus-visible')) {
                      setHoveredSlotId(item.id);
                    }
                  } catch {
                    setHoveredSlotId(item.id);
                  }
                }}
                onBlur={() => {
                  if (hoveredSlotId === item.id) setHoveredSlotId(null);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  soundManager.playClick();
                  setScannerPopoverOpen(false);
                  if (isCollected) {
                    setPinnedClueId(null);
                    setHoveredSlotId(null);
                    onInspectCollected?.(item.id);
                    if (onInspectItem) {
                      onInspectItem(item);
                    } else {
                      setLocalInspectedItem(item);
                    }
                  } else if (scannedItemIds.includes(item.id)) {
                    setPinnedClueId(null);
                    onPingScannedItem?.(item);
                  } else {
                    setPinnedClueId((prev) =>
                      prev === item.id ? null : item.id
                    );
                  }
                }}
                data-item-status={status}
                aria-label={
                  isCollected
                    ? status === 'key-used'
                      ? `${item.name} (Accès déverrouillé)`
                      : status === 'clue-active'
                      ? `${item.name} (Utile pour l'étape en cours)`
                      : status === 'clue-resolved'
                      ? `${item.name} (Exploité)`
                      : item.name
                    : scannedItemIds.includes(item.id)
                    ? `Élément localisé par la Sonde : ${item.searchClue}`
                    : 'Élément à trouver dans la salle'
                }
                className={`group relative w-11 h-11 sm:w-12 sm:h-12 rounded-lg border flex items-center justify-center transition-all duration-200 cursor-pointer shrink-0 overflow-visible ${
                  isCollected
                    ? status === 'key-ready'
                      ? 'bg-[#2a2013] hover:bg-[#352717] border-amber-300/60 shadow-[inset_0_1px_0_rgba(255,244,214,0.18),0_2px_10px_rgba(251,191,36,0.2)]'
                      : isClueActive
                      ? 'bg-white/[0.11] hover:bg-white/[0.16] border-white/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_0_12px_rgba(241,245,249,0.16)]'
                      : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/[0.14] hover:border-white/[0.28]'
                    : scannedItemIds.includes(item.id)
                    ? 'bg-[#10222b] hover:bg-[#162d39] border-dashed border-cyan-400/60 shadow-[inset_0_2px_6px_rgba(0,0,0,0.45),0_0_12px_rgba(34,211,238,0.18)]'
                    : 'bg-black/45 hover:bg-white/[0.06] border-dashed border-white/[0.12] hover:border-white/[0.26]'
                }`}
              >
                {/* Radial Arrival Burst Ring on Landing */}
                <AnimatePresence>
                  {isJustLanded && !prefersReducedMotion && (
                    <motion.span
                      key={`burst-${item.id}`}
                      initial={{ scale: 0.85, opacity: 0.8 }}
                      animate={{ scale: 1.55, opacity: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.4, ease: 'easeOut' }}
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 rounded-xl border ${
                        isKey
                          ? 'border-amber-300/90 shadow-[0_0_16px_rgba(251,191,36,0.55)]'
                          : 'border-white/75 shadow-[0_0_14px_rgba(241,245,249,0.4)]'
                      }`}
                    />
                  )}
                </AnimatePresence>
                {/* Unread Ping Badge */}
                {isNew && (
                  <span
                    aria-hidden="true"
                    className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full z-10 ${
                      isKey ? 'bg-amber-400' : 'bg-slate-100'
                    }`}
                  >
                    <span
                      className={`absolute inset-0 rounded-full animate-ping opacity-75 ${
                        isKey ? 'bg-amber-300' : 'bg-white'
                      }`}
                    />
                  </span>
                )}
                {/* Sprite Thumbnail (Silhouette before pickup -> Full-Color Illustrated after landing) */}
                {item.spriteUrl ? (
                  isCollected ? (
                    <motion.img
                      key={`sprite-${item.id}`}
                      src={item.spriteUrl}
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      initial={
                        prefersReducedMotion || isJustLanded
                          ? false
                          : { scale: 0.85, opacity: 0 }
                      }
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      className="w-8 h-8 sm:w-9 sm:h-9 object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.7)] transition-transform duration-200 group-hover:scale-110 select-none pointer-events-none"
                    />
                  ) : (
                    <img
                      src={item.spriteUrl}
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      className="w-8 h-8 sm:w-9 sm:h-9 object-contain brightness-0 invert opacity-[0.22] group-hover:opacity-[0.42] transition-opacity duration-200 select-none pointer-events-none"
                    />
                  )
                ) : (
                  <ItemIcon
                    className={`w-4 h-4 shrink-0 ${
                      isCollected
                        ? isKey
                          ? 'text-amber-300'
                          : 'text-slate-200'
                        : 'text-slate-600'
                    }`}
                  />
                )}
              </motion.button>
            );
          })}
        </div>

        <SlotPortalTooltip
          item={activeTooltipItem}
          status={activeTooltipStatus}
          isScanned={activeTooltipScanned}
          scannerCostPoints={scannerCostPoints}
          canAffordScanner={canAffordScanner}
          slotButtonRefs={localSlotButtonRefs}
          preferredPlacement={tooltipPlacement}
        />

        <span className="w-px h-6 bg-white/12 mx-0.5 shrink-0" aria-hidden="true" />

        {(() => {
          const allItemsCollected =
            items.length > 0 &&
            items.every(
              (it) =>
                collectedItems.includes(it.id) && !inFlightItemIds.includes(it.id)
            );
          const remainingClues = items.filter(
            (it) =>
              (!collectedItems.includes(it.id) || inFlightItemIds.includes(it.id)) &&
              !scannedItemIds.includes(it.id)
          ).length;
          const isPaidScan = !allItemsCollected && scannerCostPoints > 0;
          const isInsufficientPoints = isPaidScan && !canAffordScanner;

          return (
            <>
              <button
                ref={scannerBtnRef}
                type="button"
                disabled={scannerActive}
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'touch') setScannerHovered(true);
                }}
                onPointerLeave={() => setScannerHovered(false)}
                onFocus={(e) => {
                  try {
                    if (e.currentTarget.matches(':focus-visible')) {
                      setScannerHovered(true);
                    }
                  } catch {
                    setScannerHovered(true);
                  }
                }}
                onBlur={() => setScannerHovered(false)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (scannerActive) return;
                  setPinnedClueId(null);
                  setHoveredSlotId(null);
                  if (isPaidScan) {
                    soundManager.playClick();
                    setScannerHovered(false);
                    setScannerPopoverOpen((prev) => !prev);
                  } else {
                    setScannerPopoverOpen(false);
                    onTriggerScanner();
                  }
                }}
                data-testid="room-scanner-btn"
                data-scanner-cost={allItemsCollected ? 0 : scannerCostPoints}
                data-scanner-complete={allItemsCollected ? 'true' : 'false'}
                aria-expanded={isPaidScan ? scannerPopoverOpen : undefined}
                aria-haspopup={isPaidScan ? 'dialog' : undefined}
                aria-label={
                  allItemsCollected
                    ? 'Fouille terminée — tous les éléments de cette salle ont été trouvés'
                    : isPaidScan
                    ? isInsufficientPoints
                      ? `Sonde de localisation (${scannerCostPoints} points requis)`
                      : `Sonde de localisation (${scannerCostPoints} points, ${remainingClues} élément${remainingClues > 1 ? 's' : ''} restant${remainingClues > 1 ? 's' : ''})`
                    : remainingClues === 0
                    ? 'Éléments restants déjà localisés — cliquer pour revoir un emplacement (gratuit)'
                    : 'Sonde de localisation — repérer un élément caché (gratuit)'
                }
                className={`group relative w-11 h-11 sm:w-12 sm:h-12 rounded-lg border flex items-center justify-center transition-all duration-200 shrink-0 overflow-visible ${
                  allItemsCollected
                    ? 'bg-[#122621] hover:bg-[#17302a] border-emerald-400/42 hover:border-emerald-300/60 cursor-pointer'
                    : scannerActive
                    ? 'bg-[#123442] border-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.45)] cursor-default'
                    : scannerPopoverOpen
                    ? 'bg-[#14303d] border-cyan-300/70 shadow-[0_0_16px_rgba(34,211,238,0.28)] cursor-pointer'
                    : isInsufficientPoints
                    ? 'bg-[#12161d] hover:bg-[#191f29] border-white/[0.12] hover:border-white/25 cursor-pointer'
                    : isPaidScan
                    ? 'bg-[#132630] hover:bg-[#19323f] border-cyan-400/40 hover:border-cyan-300/65 shadow-[inset_0_1px_0_rgba(255,248,230,0.12),0_3px_10px_rgba(0,0,0,0.45)] cursor-pointer'
                    : 'bg-white/[0.06] hover:bg-cyan-950/60 border-white/[0.12] hover:border-cyan-300/45 cursor-pointer'
                }`}
              >
                {scannerActive && !allItemsCollected && !prefersReducedMotion && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-xl border-2 border-cyan-300/80 animate-ping opacity-60"
                  />
                )}
                <img
                  src={SONDE_SPRITE_URL}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className={`w-9 h-9 sm:w-10 sm:h-10 object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.7)] transition-all duration-200 select-none pointer-events-none ${
                    allItemsCollected
                      ? 'opacity-75 group-hover:opacity-95'
                      : scannerActive
                      ? 'scale-105 brightness-110'
                      : isInsufficientPoints
                      ? 'opacity-55 saturate-50 group-hover:opacity-80 group-hover:scale-105'
                      : 'group-hover:scale-110'
                  }`}
                />
                {allItemsCollected ? (
                  <span
                    aria-hidden="true"
                    data-testid="room-scanner-complete-badge"
                    className="pointer-events-none absolute -top-1 -right-1 w-4 h-4 rounded-full bg-slate-950/95 border border-emerald-400/60 flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.7)]"
                  >
                    <Check className="w-2.5 h-2.5 text-emerald-300 stroke-[3]" />
                  </span>
                ) : (
                  !scannerActive &&
                  isInsufficientPoints && (
                    <span
                      aria-hidden="true"
                      data-testid="room-scanner-lock-badge"
                      className="pointer-events-none absolute -top-1 -right-1 w-4 h-4 rounded-full bg-slate-950/95 border border-amber-400/55 flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.7)]"
                    >
                      <Lock className="w-2.5 h-2.5 text-amber-300" />
                    </span>
                  )
                )}
              </button>

              <ScannerPortalTooltip
                visible={scannerHovered && !scannerPopoverOpen}
                triggerRef={scannerBtnRef}
                scannerActive={scannerActive}
                scannerCostPoints={scannerCostPoints}
                canAffordScanner={canAffordScanner}
                allItemsCollected={allItemsCollected}
                remainingUnscannedClues={remainingClues}
                preferredPlacement={tooltipPlacement}
              />

              <ScannerActivationPopover
                open={scannerPopoverOpen && isPaidScan && !scannerActive}
                triggerRef={scannerBtnRef}
                remainingClues={remainingClues}
                scannerCostPoints={scannerCostPoints}
                canAffordScanner={canAffordScanner}
                preferredPlacement={tooltipPlacement}
                onClose={() => setScannerPopoverOpen(false)}
                onConfirm={() => {
                  setScannerPopoverOpen(false);
                  onTriggerScanner();
                }}
              />
            </>
          );
        })()}
      </div>

      {/* Standalone fallback showcase if parent does not supply onInspectItem */}
      {!onInspectItem && (
        <ItemInspectionShowcase
          item={localInspectedItem}
          mode="inspect"
          onClose={() => setLocalInspectedItem(null)}
        />
      )}
    </>
  );
}
