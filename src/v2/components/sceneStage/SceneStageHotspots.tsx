import React, { useState, useRef, useLayoutEffect } from 'react';
import { motion, AnimatePresence, type MotionValue } from 'motion/react';
import type {
  DepthLayerId,
  HotspotStatus,
  InventoryItem,
  RoomHotspot,
} from '../../types';
import { EASE_OUT_EXPO } from '../../../utils/motion';
import { soundManager } from '../../../utils/soundManager';
import {
  clampTooltipRectToBounds,
  getHotspotTooltipAnchor,
} from '../../utils/tooltipPosition';
import {
  resolvePropGlowTone,
  resolveRoomZoneToneKey,
  type PropGlowTone,
} from '../../utils/itemVisualTone';

export const MULTI_PLANE_MAX_SHIFT_X = 28;
export const MULTI_PLANE_MAX_SHIFT_Y = 14;

export const LAYER_Z_INDEX: Record<DepthLayerId, string> = {
  far: 'z-10',
  mid: 'z-20',
  near: 'z-30',
  fore: 'z-[34]',
};

export function getZoneTone(
  status: HotspotStatus,
  hotspotKind?: RoomHotspot['kind'],
  itemKind?: InventoryItem['kind']
) {
  const toneKey = resolveRoomZoneToneKey(status, hotspotKind, itemKind);
  const subText: string | null =
    status === 'completed'
      ? 'Stabilisé'
      : status === 'collected'
      ? 'Archivé'
      : status === 'locked'
      ? 'Verrouillé'
      : null;

  switch (toneKey) {
    case 'cyan':
      return {
        glow: 'bg-[radial-gradient(ellipse_closest-side_at_center,rgba(34,211,238,0.22)_0%,rgba(34,211,238,0.06)_48%,transparent_94%)]',
        beaconGlow:
          'bg-[radial-gradient(ellipse_closest-side_at_center,rgba(34,211,238,0.14)_0%,transparent_90%)]',
        beaconPing: 'border-cyan-300/75',
        beaconRing:
          'border-cyan-300/85 bg-cyan-400/15 shadow-[0_0_16px_rgba(34,211,238,0.45)]',
        beaconDot: 'bg-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.95)]',
        focusRing: 'focus-visible:ring-cyan-300/75',
        pill: 'bg-[#0b0f16]/90 border-cyan-300/28 text-cyan-50',
        subText,
      };
    case 'emerald':
      return {
        glow:
          status === 'collected'
            ? 'bg-[radial-gradient(ellipse_closest-side_at_center,rgba(16,185,129,0.13)_0%,transparent_92%)]'
            : 'bg-[radial-gradient(ellipse_closest-side_at_center,rgba(16,185,129,0.22)_0%,rgba(16,185,129,0.06)_48%,transparent_94%)]',
        beaconGlow:
          'bg-[radial-gradient(ellipse_closest-side_at_center,rgba(16,185,129,0.16)_0%,transparent_90%)]',
        beaconPing: 'border-emerald-300/75',
        beaconRing:
          'border-emerald-300/85 bg-emerald-400/15 shadow-[0_0_16px_rgba(16,185,129,0.45)]',
        beaconDot: 'bg-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.95)]',
        focusRing: 'focus-visible:ring-emerald-300/75',
        pill: 'bg-[#0b0f16]/90 border-emerald-300/26 text-emerald-100',
        subText,
      };
    case 'gold':
      return {
        glow: 'bg-[radial-gradient(ellipse_closest-side_at_center,rgba(251,191,36,0.22)_0%,rgba(251,191,36,0.06)_48%,transparent_94%)]',
        beaconGlow:
          'bg-[radial-gradient(ellipse_closest-side_at_center,rgba(251,191,36,0.15)_0%,transparent_90%)]',
        beaconPing: 'border-amber-300/75',
        beaconRing:
          'border-amber-300/85 bg-amber-400/15 shadow-[0_0_16px_rgba(251,191,36,0.45)]',
        beaconDot: 'bg-amber-200 shadow-[0_0_10px_rgba(251,191,36,0.95)]',
        focusRing: 'focus-visible:ring-amber-300/75',
        pill: 'bg-[#0b0f16]/90 border-amber-300/30 text-amber-50',
        subText,
      };
    case 'locked':
      return {
        glow: 'bg-[radial-gradient(ellipse_closest-side_at_center,rgba(148,163,184,0.15)_0%,transparent_92%)]',
        beaconGlow:
          'bg-[radial-gradient(ellipse_closest-side_at_center,rgba(148,163,184,0.1)_0%,transparent_88%)]',
        beaconPing: 'border-slate-300/55',
        beaconRing:
          'border-white/40 bg-slate-900/30 shadow-[0_0_12px_rgba(148,163,184,0.3)]',
        beaconDot: 'bg-slate-200/90 shadow-[0_0_8px_rgba(226,232,240,0.7)]',
        focusRing: 'focus-visible:ring-white/55',
        pill: 'bg-[#0b0f16]/88 border-white/[0.14] text-slate-200',
        subText,
      };
    default:
      return {
        glow: 'bg-[radial-gradient(ellipse_closest-side_at_center,rgba(241,245,249,0.18)_0%,rgba(241,245,249,0.05)_48%,transparent_94%)]',
        beaconGlow:
          'bg-[radial-gradient(ellipse_closest-side_at_center,rgba(241,245,249,0.12)_0%,transparent_90%)]',
        beaconPing: 'border-white/70',
        beaconRing:
          'border-white/80 bg-white/12 shadow-[0_0_14px_rgba(241,245,249,0.35)]',
        beaconDot: 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)]',
        focusRing: 'focus-visible:ring-white/70',
        pill: 'bg-[#0b0f16]/90 border-white/[0.18] text-slate-100',
        subText,
      };
  }
}

export function getPropHoverFilter(
  glowTone: PropGlowTone,
  isHighlighted: boolean,
  isHovered: boolean
): string {
  if (!isHovered && !isHighlighted) return 'none';
  if (isHovered) {
    return 'brightness(1.14) contrast(1.04) drop-shadow(0 4px 6px rgba(0,0,0,0.42))';
  }
  if (glowTone === 'gold') {
    return 'brightness(1.09) drop-shadow(0 0 1.2px rgba(254,240,138,0.88)) drop-shadow(0 0 5px rgba(251,191,36,0.46))';
  }
  return 'brightness(1.09) drop-shadow(0 0 1.2px rgba(255,255,255,0.82)) drop-shadow(0 0 5px rgba(226,232,240,0.44))';
}

export interface HotspotLabelPillProps {
  hotspot: RoomHotspot;
  stageRef: React.RefObject<HTMLDivElement | null>;
  stageLayoutKey: string;
  topCropRatio?: number;
  planeDepth?: number;
  parallaxDisabled?: boolean;
  parallaxX?: MotionValue<number>;
  parallaxY?: MotionValue<number>;
  pillClassName: string;
  subText: string | null;
}

export function HotspotLabelPill({
  hotspot,
  stageRef,
  stageLayoutKey,
  topCropRatio = 0,
  planeDepth = 0,
  parallaxDisabled = true,
  parallaxX,
  parallaxY,
  pillClassName,
  subText,
}: HotspotLabelPillProps) {
  const anchor = getHotspotTooltipAnchor(hotspot, { topCropRatio });
  const anchorRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState({ dx: 0, dy: 0 });

  useLayoutEffect(() => {
    const stageEl = stageRef.current;
    const anchorEl = anchorRef.current;
    if (!stageEl || !anchorEl) return;
    const stageRect = stageEl.getBoundingClientRect();
    const rawRect = anchorEl.getBoundingClientRect();
    if (stageRect.width === 0 || rawRect.width === 0) return;

    const scale = anchorEl.offsetWidth > 0 ? rawRect.width / anchorEl.offsetWidth : 1;
    const shiftX = parallaxDisabled || !parallaxX ? 0 : parallaxX.get();
    const shiftY = parallaxDisabled || !parallaxY ? 0 : parallaxY.get();
    const restRect = {
      left: rawRect.left - shiftX,
      right: rawRect.right - shiftX,
      top: rawRect.top - shiftY,
      bottom: rawRect.bottom - shiftY,
      width: rawRect.width,
      height: rawRect.height,
    };

    const visibleLeft = Math.max(stageRect.left, 0);
    const visibleRight = Math.min(stageRect.right, window.innerWidth);
    const visibleTop = Math.max(stageRect.top, 56);
    const visibleBottom = Math.min(stageRect.bottom, window.innerHeight);
    const visibleBounds = {
      left: visibleLeft,
      right: visibleRight,
      top: visibleTop,
      bottom: visibleBottom,
      width: Math.max(0, visibleRight - visibleLeft),
      height: Math.max(0, visibleBottom - visibleTop),
    };

    const maxTravelX = parallaxDisabled ? 0 : 0.5 * MULTI_PLANE_MAX_SHIFT_X * planeDepth;
    const maxTravelY = parallaxDisabled ? 0 : 0.5 * MULTI_PLANE_MAX_SHIFT_Y * planeDepth;
    const padX = 10 + Math.ceil(maxTravelX);
    const padY = 10 + Math.ceil(maxTravelY);

    const next = clampTooltipRectToBounds(restRect, visibleBounds, {
      scale,
      padX,
      padY,
    });
    setOffset((prev) => (prev.dx === next.dx && prev.dy === next.dy ? prev : next));
  }, [
    hotspot.id,
    hotspot.x,
    hotspot.y,
    hotspot.width,
    hotspot.height,
    hotspot.label,
    subText,
    anchor.className,
    stageRef,
    stageLayoutKey,
    planeDepth,
    parallaxDisabled,
    parallaxX,
    parallaxY,
  ]);

  return (
    <div
      ref={anchorRef}
      className={`pointer-events-none absolute ${anchor.className}`}
    >
      <div
        style={
          offset.dx !== 0 || offset.dy !== 0
            ? { transform: `translate3d(${offset.dx}px, ${offset.dy}px, 0)` }
            : undefined
        }
        className={`w-max max-w-[min(220px,80vw)] sm:whitespace-nowrap border shadow-[0_6px_18px_rgba(0,0,0,0.34)] text-center transition-opacity duration-150 ${
          subText ? 'rounded-xl px-3 py-1.5' : 'rounded-full px-3 py-1'
        } ${pillClassName}`}
      >
        <span className="block text-[11.5px] font-medium tracking-[0.01em] leading-snug">
          {hotspot.label}
        </span>
        {subText && (
          <span className="mt-0.5 block text-[9px] font-mono uppercase tracking-[0.13em] opacity-65 leading-none">
            {subText}
          </span>
        )}
      </div>
    </div>
  );
}

export interface LayerScenePropsProps {
  items: InventoryItem[];
  collectedSet: Set<string>;
  openContainerSet: Set<string>;
  hoveredItemId: string | null;
  highlightedItemId: string | null;
  persistentScannedItemSet: Set<string>;
  scannerActive: boolean;
  isStabilized: boolean;
  prefersReducedMotion: boolean;
}

/**
 * Architecture inversée : affiche les sprites RGBA natifs des objets physiques
 * directement soudés à leur plan de profondeur tant qu'ils ne sont pas collectés,
 * avec élévation et éclaircissement subtil au survol avant disparition au clic.
 */
export function LayerSceneProps({
  items,
  collectedSet,
  openContainerSet,
  hoveredItemId,
  highlightedItemId,
  persistentScannedItemSet,
  scannerActive,
  isStabilized,
  prefersReducedMotion,
}: LayerScenePropsProps) {
  return (
    <AnimatePresence initial={false}>
      {items.map((item) => {
        const prop = item.sceneProp;
        if (!prop || collectedSet.has(item.id)) return null;
        if (prop.containedIn && !openContainerSet.has(prop.containedIn)) return null;

        const isHovered = hoveredItemId === item.id;
        const isCueActive =
          highlightedItemId === item.id ||
          persistentScannedItemSet.has(item.id) ||
          scannerActive;
        const glowTone = resolvePropGlowTone(item.kind);
        const filter = getPropHoverFilter(glowTone, isCueActive, isHovered);
        const src = isStabilized && prop.stabilizedSrc ? prop.stabilizedSrc : prop.src;
        const baseRotate = prop.rotateDeg ?? 0;
        const isContained = Boolean(prop.containedIn);

        return (
          <motion.img
            key={`scene-prop-${item.id}`}
            data-scene-prop={item.id}
            data-scene-prop-layer={prop.layer}
            src={src}
            alt=""
            aria-hidden="true"
            draggable={false}
            decoding="async"
            fetchPriority="high"
            initial={
              isContained && !prefersReducedMotion
                ? { opacity: 0, x: '-55%', y: '-8%', scale: 0.94, rotate: baseRotate }
                : false
            }
            animate={{
              opacity: 1,
              x: '0%',
              y: isHovered && !prefersReducedMotion ? -2 : 0,
              scale: isHovered && !prefersReducedMotion ? 1.03 : 1,
              rotate: baseRotate,
            }}
            exit={
              prefersReducedMotion
                ? { opacity: 0, transition: { duration: 0 } }
                : {
                    opacity: 0,
                    scale: 1.06,
                    y: -12,
                    transition: { duration: 0.16, ease: EASE_OUT_EXPO },
                  }
            }
            transition={{
              duration: prefersReducedMotion ? 0 : 0.22,
              delay: isContained && !prefersReducedMotion ? 0.04 : 0,
              ease: EASE_OUT_EXPO,
            }}
            style={{
              left: `${prop.left}%`,
              top: `${prop.top}%`,
              width: `${prop.width}%`,
              height: `${prop.height}%`,
              filter,
              transition: 'filter 180ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className={`absolute object-contain pointer-events-none select-none z-[15] ${
              isCueActive && !isHovered && !prefersReducedMotion ? 'animate-pulse' : ''
            }`}
          />
        );
      })}
    </AnimatePresence>
  );
}

export interface HotspotButtonListProps {
  hotspots: RoomHotspot[];
  itemsById: Map<string, InventoryItem>;
  openContainerSet: Set<string>;
  getStatus: (hotspot: RoomHotspot) => HotspotStatus;
  onHotspotClick: (hotspot: RoomHotspot, sourceRect?: DOMRect) => void;
  hoveredId: string | null;
  setHoveredId: (id: string | null) => void;
  highlightedHotspotId: string | null;
  persistentScannedHotspotSet: Set<string>;
  scannerActive: boolean;
  zoomOrigin: { x: number; y: number } | null;
  prefersReducedMotion: boolean;
  stageRef: React.RefObject<HTMLDivElement | null>;
  stageLayoutKey?: string;
  topCropRatio?: number;
  renderLabels?: boolean;
}

export function HotspotButtonList({
  hotspots,
  itemsById,
  openContainerSet,
  getStatus,
  onHotspotClick,
  hoveredId,
  setHoveredId,
  highlightedHotspotId,
  persistentScannedHotspotSet,
  scannerActive,
  zoomOrigin,
  prefersReducedMotion,
  stageRef,
  stageLayoutKey = '',
  topCropRatio = 0,
  renderLabels = true,
}: HotspotButtonListProps) {
  return (
    <>
      {hotspots.map((hotspot) => {
        if (hotspot.containedIn && !openContainerSet.has(hotspot.containedIn)) {
          return null;
        }
        const status = getStatus(hotspot);
        const itemDef =
          hotspot.kind === 'item' && hotspot.itemId
            ? itemsById.get(hotspot.itemId)
            : undefined;
        const isPhysicalRemovable = Boolean(itemDef?.sceneProp);
        // Physical items removed from the room no longer leave a ghost hitbox in the scene
        if (status === 'collected' && isPhysicalRemovable) {
          return null;
        }

        const hasSceneProp = Boolean(itemDef?.sceneProp);
        const hasNativeVisualHover = hasSceneProp || Boolean(hotspot.hoverScreenQuad);
        const isContained = Boolean(hotspot.containedIn);
        const tone = getZoneTone(status, hotspot.kind, itemDef?.kind);
        const isHighlighted = highlightedHotspotId === hotspot.id;
        const isPersistentScanned =
          persistentScannedHotspotSet.has(hotspot.id) && status !== 'collected';
        const isHovered = hoveredId === hotspot.id;
        const isExitReady =
          hotspot.kind === 'exit' && status === 'active-objective';
        const isScanTarget =
          scannerActive &&
          status !== 'completed' &&
          status !== 'collected' &&
          status !== 'locked';
        const showLabel =
          !zoomOrigin &&
          (isHovered || isHighlighted || isScanTarget || isExitReady);

        // When an uncollected item has a native RGBA sceneProp or perspective screen quad,
        // the native visual element lifts/glows directly. For non-native hotspots, keep the
        // button borderless and render a closest-side radial bloom plus a centered beacon
        // when scanned/highlighted/ready, avoiding flat rectangular bounding boxes.
        const showBeacon =
          !hasNativeVisualHover &&
          !zoomOrigin &&
          (isHighlighted || isScanTarget || isPersistentScanned || isExitReady);
        const showRadialGlow =
          !hasNativeVisualHover && !zoomOrigin && (isHovered || showBeacon);
        const zLayer = isContained
          ? 'z-[35]'
          : isHovered
          ? 'z-30'
          : isHighlighted || isScanTarget || isPersistentScanned
          ? 'z-25'
          : 'z-20';
        const boxHighlightClass = `${zLayer} bg-transparent focus-visible:ring-2 ${tone.focusRing}`;

        return (
          <button
            key={hotspot.id}
            type="button"
            data-hotspot-id={hotspot.id}
            data-hotspot-layer={hotspot.layer ?? 'far'}
            onClick={(e) => {
              e.stopPropagation();
              setHoveredId(null);
              onHotspotClick(hotspot, e.currentTarget.getBoundingClientRect());
            }}
            onPointerEnter={(e) => {
              if (e.pointerType !== 'mouse') return;
              setHoveredId(hotspot.id);
              if (status !== 'locked') {
                soundManager.playHotspotHover();
              }
            }}
            onPointerLeave={(e) => {
              if (e.pointerType !== 'mouse') return;
              setHoveredId(null);
            }}
            onFocus={(e) => {
              if (e.currentTarget.matches(':focus-visible')) {
                setHoveredId(hotspot.id);
              }
            }}
            onBlur={() => setHoveredId(null)}
            aria-label={`${hotspot.label}${tone.subText ? ` (${tone.subText})` : ''}`}
            style={{
              left: `${hotspot.x}%`,
              top: `${hotspot.y}%`,
              width: `${hotspot.width ?? 10}%`,
              height: `${hotspot.height ?? 12}%`,
            }}
            className={`group pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl cursor-pointer transition-[opacity,box-shadow,background-color] duration-200 focus:outline-none ${boxHighlightClass}`}
          >
            {!hasNativeVisualHover && !zoomOrigin && (
              <span
                aria-hidden="true"
                data-hotspot-glow={hotspot.id}
                className={`pointer-events-none absolute inset-0 transition-opacity duration-200 ${
                  isHovered ? tone.glow : tone.beaconGlow
                } ${showRadialGlow ? 'opacity-100' : 'opacity-0'}`}
              />
            )}
            {showBeacon && (
              <span
                aria-hidden="true"
                data-hotspot-beacon={hotspot.id}
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
              >
                {!prefersReducedMotion && !isHovered && (
                  <span
                    className={`absolute w-9 h-9 rounded-full border-2 ${tone.beaconPing} animate-ping`}
                  />
                )}
                <span
                  className={`w-6 h-6 rounded-full border backdrop-blur-[1px] transition-transform duration-200 ${
                    tone.beaconRing
                  } ${isHovered ? 'scale-110' : 'scale-100'}`}
                />
                <span className={`absolute w-2.5 h-2.5 rounded-full ${tone.beaconDot}`} />
              </span>
            )}
            {renderLabels && showLabel && (
              <HotspotLabelPill
                hotspot={hotspot}
                stageRef={stageRef}
                stageLayoutKey={stageLayoutKey}
                topCropRatio={topCropRatio}
                pillClassName={tone.pill}
                subText={tone.subText}
              />
            )}
          </button>
        );
      })}
    </>
  );
}
