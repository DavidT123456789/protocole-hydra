import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  motion,
  AnimatePresence,
  useReducedMotion,
  useMotionValue,
  useSpring,
} from 'motion/react';
import type {
  DepthLayerId,
  HotspotStatus,
  InventoryItem,
  RoomDepthPlane,
  RoomHotspot,
  RoomInteractiveContainer,
  StageVisualConfig,
} from '../types';
import type { BonusMissionId } from '../../components/BonusMissions';
import type { SecretVaultConfig } from '../utils/secretVaultRules';
import { ACT1_STAGE_VISUALS } from '../data/act1Data';
import { EASE_OUT_EXPO } from '../../utils/motion';
import {
  TOUCH_PARALLAX_RETURN_DELAY_MS,
  clamp,
  computeTouchDragParallax,
  computeViewportOverscanScale,
  hasExceededDragThreshold,
} from '../utils/parallaxMath';
import { computeFullScreenStageLayout } from '../utils/viewportStageMath';
import {
  HotspotButtonList,
  MULTI_PLANE_MAX_SHIFT_X,
  MULTI_PLANE_MAX_SHIFT_Y,
} from './sceneStage/SceneStageHotspots';
import { DepthPlaneTooltipLayer } from './sceneStage/SceneStageTooltips';
import { DepthPlaneContainer } from './sceneStage/DepthPlaneContainer';
import { ParallaxDustPlane } from './RoomDustLayer';

export type RoomEvolutionStage = number;

interface SceneStage25DProps {
  alertImageUrl: string;
  stabilizedImageUrl: string;
  parallaxPlanes?: RoomDepthPlane[];
  interactiveContainers?: RoomInteractiveContainer[];
  openContainerIds?: string[];
  onToggleContainer?: (containerId: string) => void;
  stabilizationRatio: number;
  evolutionStage?: RoomEvolutionStage;
  evolutionPulseKey?: number;
  visualConfig?: StageVisualConfig;
  hotspots: RoomHotspot[];
  items?: InventoryItem[];
  collectedItems?: string[];
  getStatus: (hotspot: RoomHotspot) => HotspotStatus;
  onHotspotClick: (hotspot: RoomHotspot, sourceRect?: DOMRect) => void;
  highlightedHotspotId?: string | null;
  persistentScannedItemIds?: string[];
  persistentScannedHotspotIds?: string[];
  persistentScannedContainerIds?: string[];
  scannerActive?: boolean;
  zoomOrigin?: { x: number; y: number } | null;
  secretVaults?: SecretVaultConfig[];
  unlockedSecretIds?: BonusMissionId[];
  completedSecretIds?: BonusMissionId[];
  onSecretVaultClick?: (vault: SecretVaultConfig) => void;
  overlay?: React.ReactNode;
  onStageBackdropClick?: () => void;
  fullScreen?: boolean;
  entryDolly?: boolean;
  paused?: boolean;
}

function resolveStageFromRatio(ratio: number, maxStage: number): number {
  if (ratio >= 0.99) return maxStage;
  if (ratio <= 0) return 0;
  return Math.max(0, Math.min(maxStage, Math.round(ratio * maxStage)));
}


export default function SceneStage25D({
  alertImageUrl,
  stabilizedImageUrl,
  parallaxPlanes,
  interactiveContainers = [],
  openContainerIds = [],
  onToggleContainer,
  stabilizationRatio,
  evolutionStage,
  evolutionPulseKey = 0,
  visualConfig = ACT1_STAGE_VISUALS,
  hotspots,
  items = [],
  collectedItems = [],
  getStatus,
  onHotspotClick,
  highlightedHotspotId = null,
  persistentScannedItemIds = [],
  persistentScannedHotspotIds = [],
  persistentScannedContainerIds = [],
  scannerActive = false,
  zoomOrigin = null,
  secretVaults = [],
  unlockedSecretIds = [],
  completedSecretIds = [],
  onSecretVaultClick,
  overlay,
  onStageBackdropClick,
  fullScreen = true,
  entryDolly = false,
  paused = false,
}: SceneStage25DProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const stageRef = useRef<HTMLDivElement>(null);
  const touchDragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startNormX: number;
    startNormY: number;
    isDragging: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);
  const suppressClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchReturnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const clearTouchReturnTimer = () => {
    if (touchReturnTimerRef.current !== null) {
      clearTimeout(touchReturnTimerRef.current);
      touchReturnTimerRef.current = null;
    }
  };

  const clearSuppressClickTimer = () => {
    if (suppressClickTimerRef.current !== null) {
      clearTimeout(suppressClickTimerRef.current);
      suppressClickTimerRef.current = null;
    }
  };
  const [fallbackStageSize, setFallbackStageSize] = useState({ width: 0, height: 0 });
  const [viewportLayout, setViewportLayout] = useState(() =>
    typeof window !== 'undefined'
      ? computeFullScreenStageLayout(window.innerWidth, window.innerHeight)
      : computeFullScreenStageLayout(1440, 900)
  );

  useEffect(() => {
    if (!fullScreen || typeof window === 'undefined') return;
    const handleResize = () => {
      setViewportLayout(
        computeFullScreenStageLayout(window.innerWidth, window.innerHeight)
      );
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [fullScreen]);

  useEffect(() => {
    if (fullScreen || typeof window === 'undefined') return;
    const el = stageRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      setFallbackStageSize((prev) =>
        prev.width === w && prev.height === h ? prev : { width: w, height: h }
      );
    };
    updateSize();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateSize);
      ro.observe(el);
    }
    window.addEventListener('resize', updateSize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [fullScreen]);

  const stageLayoutKey = fullScreen
    ? `${viewportLayout.stageWidth}x${viewportLayout.stageHeight}`
    : `${fallbackStageSize.width}x${fallbackStageSize.height}`;
  const topCropRatio = fullScreen ? viewportLayout.topCropRatio : 0;

  // Smooth spring normalized pointer [-0.5, 0.5] driving all depth planes at 60fps without React re-renders
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 120, damping: 24, mass: 0.65 });
  const smoothY = useSpring(pointerY, { stiffness: 120, damping: 24, mass: 0.65 });

  const hasMultiPlane = Boolean(parallaxPlanes && parallaxPlanes.length > 0);
  const parallaxDisabled = prefersReducedMotion;
  const pointerInputPaused = prefersReducedMotion || Boolean(zoomOrigin);

  useEffect(() => {
    if (pointerInputPaused) {
      clearTouchReturnTimer();
      clearSuppressClickTimer();
      touchDragRef.current = null;
      suppressNextClickRef.current = false;
      pointerX.set(0);
      pointerY.set(0);
    }
  }, [pointerInputPaused, pointerX, pointerY]);

  useEffect(() => {
    const resetPointer = () => {
      clearTouchReturnTimer();
      clearSuppressClickTimer();
      touchDragRef.current = null;
      suppressNextClickRef.current = false;
      pointerX.set(0);
      pointerY.set(0);
    };
    window.addEventListener('blur', resetPointer);
    return () => {
      window.removeEventListener('blur', resetPointer);
      clearTouchReturnTimer();
      clearSuppressClickTimer();
    };
  }, [pointerX, pointerY]);

  useEffect(() => {
    if (!hasMultiPlane || pointerInputPaused || typeof window === 'undefined') {
      return;
    }

    const finishTouchDrag = (pointerId: number) => {
      const drag = touchDragRef.current;
      if (!drag || drag.pointerId !== pointerId) return;
      const wasDragging = drag.isDragging;
      touchDragRef.current = null;
      if (wasDragging) {
        suppressNextClickRef.current = true;
        clearSuppressClickTimer();
        suppressClickTimerRef.current = setTimeout(() => {
          suppressNextClickRef.current = false;
          suppressClickTimerRef.current = null;
        }, 350);
        clearTouchReturnTimer();
        touchReturnTimerRef.current = setTimeout(() => {
          touchReturnTimerRef.current = null;
          pointerX.set(0);
          pointerY.set(0);
        }, TOUCH_PARALLAX_RETURN_DELAY_MS);
      }
    };

    const onWindowPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      const drag = touchDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      const dx = e.clientX - drag.startClientX;
      const dy = e.clientY - drag.startClientY;
      if (!drag.isDragging) {
        if (!hasExceededDragThreshold(dx, dy)) return;
        drag.isDragging = true;
        suppressNextClickRef.current = true;
        clearSuppressClickTimer();
        setHoveredId((prev) => (prev === null ? prev : null));
      }
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return;
      const next = computeTouchDragParallax(
        dx,
        dy,
        rect.width,
        rect.height,
        drag.startNormX,
        drag.startNormY
      );
      pointerX.set(next.x);
      pointerY.set(next.y);
    };

    const onWindowPointerEnd = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      finishTouchDrag(e.pointerId);
    };

    window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
    window.addEventListener('pointerup', onWindowPointerEnd, { passive: true });
    window.addEventListener('pointercancel', onWindowPointerEnd, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerEnd);
      window.removeEventListener('pointercancel', onWindowPointerEnd);
    };
  }, [hasMultiPlane, pointerInputPaused, pointerX, pointerY]);

  const uniformOverscanScale = useMemo(() => {
    if (!parallaxPlanes || parallaxPlanes.length === 0) return 1.02;
    const maxDepth = Math.max(...parallaxPlanes.map((p) => p.depth), 0.25);
    const explicitMax = Math.max(...parallaxPlanes.map((p) => p.scale ?? 1));
    const dollyOverscanFloor = maxDepth > 1.2 ? 1.07 : 1.052;
    const effectiveExplicit =
      entryDolly && !prefersReducedMotion
        ? Math.max(explicitMax, dollyOverscanFloor)
        : explicitMax > 1
        ? explicitMax
        : undefined;
    const refW = fullScreen ? viewportLayout.stageWidth : 1280;
    const refH = fullScreen ? viewportLayout.stageHeight : 720;
    return computeViewportOverscanScale(
      MULTI_PLANE_MAX_SHIFT_X,
      MULTI_PLANE_MAX_SHIFT_Y,
      maxDepth,
      refW,
      refH,
      effectiveExplicit
    );
  }, [
    parallaxPlanes,
    fullScreen,
    viewportLayout.stageWidth,
    viewportLayout.stageHeight,
    entryDolly,
    prefersReducedMotion,
  ]);

  const collectedSet = useMemo(() => new Set(collectedItems), [collectedItems]);
  const openContainerSet = useMemo(() => new Set(openContainerIds), [openContainerIds]);
  const persistentScannedItemSet = useMemo(
    () => new Set(persistentScannedItemIds),
    [persistentScannedItemIds]
  );
  const persistentScannedHotspotSet = useMemo(
    () => new Set(persistentScannedHotspotIds),
    [persistentScannedHotspotIds]
  );
  const persistentScannedContainerSet = useMemo(
    () => new Set(persistentScannedContainerIds),
    [persistentScannedContainerIds]
  );
  const itemsById = useMemo(() => {
    const map = new Map<string, InventoryItem>();
    for (const it of items) map.set(it.id, it);
    return map;
  }, [items]);

  const itemsByLayer = useMemo(() => {
    const grouped: Record<DepthLayerId, InventoryItem[]> = {
      far: [],
      mid: [],
      near: [],
      fore: [],
    };
    for (const it of items) {
      if (it.sceneProp) {
        grouped[it.sceneProp.layer].push(it);
      }
    }
    return grouped;
  }, [items]);

  const hotspotsByLayer = useMemo(() => {
    const grouped: Record<DepthLayerId, RoomHotspot[]> = {
      far: [],
      mid: [],
      near: [],
      fore: [],
    };
    for (const h of hotspots) {
      grouped[h.layer ?? 'far'].push(h);
    }
    return grouped;
  }, [hotspots]);

  const containersByLayer = useMemo(() => {
    const grouped: Record<DepthLayerId, RoomInteractiveContainer[]> = {
      far: [],
      mid: [],
      near: [],
      fore: [],
    };
    for (const c of interactiveContainers) {
      grouped[c.layer].push(c);
    }
    return grouped;
  }, [interactiveContainers]);

  const unlockedSecretSet = useMemo(
    () => new Set(unlockedSecretIds),
    [unlockedSecretIds]
  );
  const completedSecretSet = useMemo(
    () => new Set(completedSecretIds),
    [completedSecretIds]
  );
  const secretVaultsByLayer = useMemo(() => {
    const grouped: Record<DepthLayerId, SecretVaultConfig[]> = {
      far: [],
      mid: [],
      near: [],
      fore: [],
    };
    for (const v of secretVaults) {
      grouped[v.layer].push(v);
    }
    return grouped;
  }, [secretVaults]);

  const standaloneDustGroups = useMemo(() => {
    const zones = visualConfig.dustZones ?? [];
    if (zones.length === 0 || !parallaxPlanes || parallaxPlanes.length === 0) {
      return [];
    }
    const mountedPlaneIds = new Set(parallaxPlanes.map((p) => p.id));
    const groups = new Map<
      string,
      {
        key: string;
        planeId: DepthLayerId;
        depth: number;
        zones: typeof zones;
      }
    >();
    for (const z of zones) {
      if (mountedPlaneIds.has(z.layer)) continue;
      const depth = z.parallaxDepth ?? 2.0;
      const key = `${z.layer}:${depth}`;
      const existing = groups.get(key);
      if (existing) {
        existing.zones.push(z);
      } else {
        groups.set(key, { key, planeId: z.layer, depth, zones: [z] });
      }
    }
    return [...groups.values()];
  }, [visualConfig.dustZones, parallaxPlanes]);

  const hoveredItemId = useMemo(() => {
    if (!hoveredId) return null;
    const hs = hotspots.find((h) => h.id === hoveredId);
    return hs?.kind === 'item' && hs.itemId ? hs.itemId : null;
  }, [hoveredId, hotspots]);

  const highlightedItemId = useMemo(() => {
    if (!highlightedHotspotId) return null;
    const hs = hotspots.find((h) => h.id === highlightedHotspotId);
    return hs?.kind === 'item' && hs.itemId ? hs.itemId : null;
  }, [highlightedHotspotId, hotspots]);

  const maxStage = visualConfig.maxStage;
  const stage = Math.max(
    0,
    Math.min(
      maxStage,
      evolutionStage ?? resolveStageFromRatio(stabilizationRatio, maxStage)
    )
  );

  const crossfades = visualConfig.globalCrossfadeByStage;
  const globalCrossfadeOpacity =
    crossfades[Math.min(stage, crossfades.length - 1)] ?? (stage >= maxStage ? 1 : 0);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      pointerInputPaused ||
      !hasMultiPlane ||
      e.pointerType !== 'touch' ||
      !e.isPrimary ||
      touchDragRef.current !== null
    ) {
      return;
    }
    clearTouchReturnTimer();
    touchDragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startNormX: pointerX.get(),
      startNormY: pointerY.get(),
      isDragging: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerInputPaused || e.pointerType === 'touch') return;
    clearTouchReturnTimer();
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const nx = clamp((e.clientX - rect.left) / rect.width - 0.5, -0.5, 0.5);
    const ny = clamp((e.clientY - rect.top) / rect.height - 0.5, -0.5, 0.5);
    pointerX.set(nx);
    pointerY.set(ny);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    pointerX.set(0);
    pointerY.set(0);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!suppressNextClickRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    suppressNextClickRef.current = false;
    clearSuppressClickTimer();
  };

  const pulseTarget =
    visualConfig.pulseTargets[stage] ??
    visualConfig.pulseTargets[1] ?? { x: '50%', y: '50%' };
  const isEmeraldPulse = visualConfig.pulseTone === 'emerald';
  const touchDragEnabled = hasMultiPlane && !pointerInputPaused;

  const stageContent = (
    <div
      ref={stageRef}
      data-stage-mode={hasMultiPlane ? 'multi-plane-25d' : 'single-plane'}
      data-viewport-fit={fullScreen ? viewportLayout.mode : 'framed'}
      onClick={() => onStageBackdropClick?.()}
      onClickCapture={!fullScreen ? handleClickCapture : undefined}
      onPointerDown={!fullScreen ? handlePointerDown : undefined}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={
        fullScreen
          ? {
              width: `${viewportLayout.stageWidth}px`,
              height: `${viewportLayout.stageHeight}px`,
            }
          : undefined
      }
      className={
        fullScreen
          ? `relative shrink-0 overflow-hidden bg-[#05070b] select-none z-10${touchDragEnabled ? ' touch-none' : ''}`
          : `relative w-full aspect-video mx-auto rounded-2xl sm:rounded-3xl overflow-hidden border border-white/15 bg-[#05070b] shadow-[0_28px_80px_rgba(0,0,0,0.82)] select-none${touchDragEnabled ? ' touch-none' : ''}`
      }
    >
      {/* Outer Camera Zoom Rig (zooms smoothly into clicked station; neutral at rest) */}
      <motion.div
        animate={
          zoomOrigin
            ? {
                scale: 1.24,
                x: `${(50 - zoomOrigin.x) * 0.22}%`,
                y: `${(50 - zoomOrigin.y) * 0.22}%`,
              }
            : { scale: 1, x: 0, y: 0 }
        }
        transition={{ duration: prefersReducedMotion ? 0 : 0.36, ease: EASE_OUT_EXPO }}
        style={{ willChange: prefersReducedMotion ? undefined : 'transform' }}
        className="absolute inset-0 w-full h-full"
      >
        {hasMultiPlane && parallaxPlanes ? (
          <>
            {parallaxPlanes.map((plane) => (
              <DepthPlaneContainer
                key={plane.id}
                plane={plane}
                smoothX={smoothX}
                smoothY={smoothY}
                uniformScale={uniformOverscanScale}
                parallaxDisabled={parallaxDisabled}
                entryDolly={entryDolly}
                prefersReducedMotion={prefersReducedMotion}
                stage={stage}
                maxStage={maxStage}
                globalCrossfadeOpacity={globalCrossfadeOpacity}
                visualConfig={visualConfig}
                planeItems={itemsByLayer[plane.id]}
                planeHotspots={hotspotsByLayer[plane.id]}
                planeContainers={containersByLayer[plane.id]}
                planeSecretVaults={secretVaultsByLayer[plane.id]}
                unlockedSecretSet={unlockedSecretSet}
                completedSecretSet={completedSecretSet}
                onSecretVaultClick={onSecretVaultClick}
                itemsById={itemsById}
                collectedSet={collectedSet}
                openContainerSet={openContainerSet}
                onToggleContainer={onToggleContainer}
                getStatus={getStatus}
                onHotspotClick={onHotspotClick}
                hoveredId={hoveredId}
                setHoveredId={setHoveredId}
                hoveredItemId={hoveredItemId}
                highlightedHotspotId={highlightedHotspotId}
                highlightedItemId={highlightedItemId}
                persistentScannedItemSet={persistentScannedItemSet}
                persistentScannedHotspotSet={persistentScannedHotspotSet}
                persistentScannedContainerSet={persistentScannedContainerSet}
                scannerActive={scannerActive}
                zoomOrigin={zoomOrigin}
                stageRef={stageRef}
                paused={paused}
              />
            ))}
            {standaloneDustGroups.map((group) => (
              <ParallaxDustPlane
                key={`dust-plane-${group.key}`}
                planeId={group.planeId}
                zones={group.zones}
                depth={group.depth}
                smoothX={smoothX}
                smoothY={smoothY}
                parallaxDisabled={parallaxDisabled}
                isStabilized={globalCrossfadeOpacity >= 0.99}
                reducedMotion={prefersReducedMotion}
                paused={paused}
              />
            ))}
            {parallaxPlanes
              .filter((plane) => plane.id !== 'fore')
              .map((plane) => (
              <DepthPlaneTooltipLayer
                key={`tooltips-${plane.id}`}
                plane={plane}
                smoothX={smoothX}
                smoothY={smoothY}
                uniformScale={uniformOverscanScale}
                parallaxDisabled={parallaxDisabled}
                planeHotspots={hotspotsByLayer[plane.id]}
                planeContainers={containersByLayer[plane.id]}
                planeSecretVaults={secretVaultsByLayer[plane.id]}
                unlockedSecretSet={unlockedSecretSet}
                completedSecretSet={completedSecretSet}
                itemsById={itemsById}
                collectedSet={collectedSet}
                openContainerSet={openContainerSet}
                getStatus={getStatus}
                hoveredId={hoveredId}
                highlightedHotspotId={highlightedHotspotId}
                scannerActive={scannerActive}
                zoomOrigin={zoomOrigin}
                stageRef={stageRef}
                stageLayoutKey={stageLayoutKey}
                topCropRatio={topCropRatio}
              />
            ))}
          </>
        ) : (
          /* Minimal resilient fallback when a room has no depth planes */
          <div className="absolute inset-0 w-full h-full">
            <img
              src={stage >= maxStage ? stabilizedImageUrl : alertImageUrl}
              alt={visualConfig.altText}
              className="absolute inset-0 w-full h-full object-cover"
              draggable={false}
            />
            <HotspotButtonList
              hotspots={hotspots}
              itemsById={itemsById}
              openContainerSet={openContainerSet}
              getStatus={getStatus}
              onHotspotClick={onHotspotClick}
              hoveredId={hoveredId}
              setHoveredId={setHoveredId}
              highlightedHotspotId={highlightedHotspotId}
              persistentScannedHotspotSet={persistentScannedHotspotSet}
              scannerActive={scannerActive}
              zoomOrigin={zoomOrigin}
              prefersReducedMotion={prefersReducedMotion}
              stageRef={stageRef}
              stageLayoutKey={stageLayoutKey}
              topCropRatio={topCropRatio}
            />
          </div>
        )}

        {/* Live Stabilization Pulse Wave when returning to room after solving */}
        <AnimatePresence>
          {evolutionPulseKey > 0 && !prefersReducedMotion && (
            <motion.div
              key={`pulse-${evolutionPulseKey}`}
              initial={{ opacity: 0.9 }}
              animate={{ opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.05, ease: 'easeOut' }}
              className="absolute inset-0 pointer-events-none z-[35] overflow-hidden"
            >
              <motion.div
                initial={{ scale: 0.25, opacity: 0.9 }}
                animate={{ scale: 2.3, opacity: 0 }}
                transition={{ duration: 0.95, ease: EASE_OUT_EXPO }}
                style={{ left: pulseTarget.x, top: pulseTarget.y }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-44 h-44 rounded-full border-2 ${
                  isEmeraldPulse
                    ? 'border-emerald-300/75 bg-[radial-gradient(circle,rgba(52,211,153,0.35)_0%,transparent_70%)]'
                    : 'border-cyan-300/75 bg-[radial-gradient(circle,rgba(34,211,238,0.35)_0%,transparent_70%)]'
                }`}
              />
              <motion.div
                initial={{ x: '-35%' }}
                animate={{ x: '135%' }}
                transition={{ duration: 0.85, ease: EASE_OUT_EXPO }}
                className={`absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent ${
                  isEmeraldPulse ? 'via-emerald-300/18' : 'via-cyan-300/18'
                } to-transparent skew-x-[-18deg]`}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Subtle Inner Frame Edge (only in non-fullscreen fallback mode) */}
      {!fullScreen && (
        <div className="absolute inset-0 rounded-2xl sm:rounded-3xl ring-1 ring-inset ring-white/10 pointer-events-none z-[38]" />
      )}

      {/* Diegetic Overlay Slot (Companion, HUD controls) */}
      {overlay && !zoomOrigin && (
        <div className="absolute inset-0 z-40 pointer-events-none">
          {overlay}
        </div>
      )}
    </div>
  );

  if (!fullScreen) {
    return stageContent;
  }

  const needsAmbientCanvas =
    viewportLayout.horizontalMargin > 0 || viewportLayout.verticalMargin > 0;

  return (
    <div
      onClick={() => onStageBackdropClick?.()}
      onClickCapture={handleClickCapture}
      onPointerDown={handlePointerDown}
      className={`fixed inset-0 w-screen h-[100dvh] overflow-hidden bg-[#05070b] flex justify-center select-none ${
        viewportLayout.verticalAlign === 'bottom' ? 'items-end' : 'items-center'
      }${touchDragEnabled ? ' touch-none' : ''}`}
    >
      {/* Subtle Deep Ambient Canvas (only mounted on tall/extreme-ultrawide viewports where margins exist) */}
      {needsAmbientCanvas && (
        <div
          aria-hidden="true"
          style={{ contain: 'strict', transform: 'translateZ(0)' }}
          className="absolute inset-0 pointer-events-none overflow-hidden z-0"
        >
          <img
            src={alertImageUrl}
            alt=""
            draggable={false}
            decoding="async"
            fetchPriority="low"
            className="absolute inset-0 w-full h-full object-cover object-center scale-105 blur-xl brightness-[0.22] saturate-[0.85]"
          />
          {globalCrossfadeOpacity > 0 && (
            <div
              style={{ opacity: globalCrossfadeOpacity }}
              className="absolute inset-0 w-full h-full transition-opacity duration-1000 ease-out"
            >
              <img
                src={stabilizedImageUrl}
                alt=""
                draggable={false}
                decoding="async"
                fetchPriority="low"
                className="absolute inset-0 w-full h-full object-cover object-center scale-105 blur-xl brightness-[0.24] saturate-[0.85]"
              />
            </div>
          )}
          <div className="absolute inset-0 bg-[#05070b]/60" />
        </div>
      )}

      {stageContent}
    </div>
  );
}
