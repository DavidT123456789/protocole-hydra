import React, { useEffect, useId, useMemo, useRef } from 'react';
import {
  animate,
  motion,
  AnimatePresence,
  useMotionValue,
  useTransform,
  type MotionValue,
} from 'motion/react';
import type {
  HotspotStatus,
  InventoryItem,
  RoomDepthPlane,
  RoomHotspot,
  RoomInteractiveContainer,
  StageVisualConfig,
} from '../../types';
import type { BonusMissionId } from '../../../components/BonusMissions';
import type { SecretVaultConfig } from '../../utils/secretVaultRules';
import PipeWaterFlowLayer from '../PipeWaterFlowLayer';
import RoomVfxLayer from '../RoomVfxLayer';
import RoomDustLayer from '../RoomDustLayer';
import {
  buildCoverAlignedDeskReflection,
  buildCoverAlignedSvgQuad,
  resolveHoloAnimationMode,
  resolveInteractiveScreenState,
  resolveScreenHoverTone,
} from '../../utils/roomVfxMath';
import { EASE_OUT_EXPO } from '../../../utils/motion';
import { soundManager } from '../../../utils/soundManager';
import { computeLayerOffset, computeRoomEntryDollyStartScale } from '../../utils/parallaxMath';
import {
  HotspotButtonList,
  LAYER_Z_INDEX,
  LayerSceneProps,
  MULTI_PLANE_MAX_SHIFT_X,
  MULTI_PLANE_MAX_SHIFT_Y,
} from './SceneStageHotspots';
import { LayerInteractiveContainers } from './LayerInteractiveContainers';

export interface DepthPlaneContainerProps {
  plane: RoomDepthPlane;
  smoothX: MotionValue<number>;
  smoothY: MotionValue<number>;
  uniformScale: number;
  parallaxDisabled: boolean;
  entryDolly?: boolean;
  prefersReducedMotion: boolean;
  stage: number;
  maxStage: number;
  globalCrossfadeOpacity: number;
  visualConfig: StageVisualConfig;
  planeItems: InventoryItem[];
  planeHotspots: RoomHotspot[];
  planeContainers: RoomInteractiveContainer[];
  planeSecretVaults: SecretVaultConfig[];
  unlockedSecretSet: Set<BonusMissionId>;
  completedSecretSet: Set<BonusMissionId>;
  onSecretVaultClick?: (vault: SecretVaultConfig) => void;
  itemsById: Map<string, InventoryItem>;
  collectedSet: Set<string>;
  openContainerSet: Set<string>;
  onToggleContainer?: (containerId: string) => void;
  getStatus: (hotspot: RoomHotspot) => HotspotStatus;
  onHotspotClick: (hotspot: RoomHotspot, sourceRect?: DOMRect) => void;
  hoveredId: string | null;
  setHoveredId: (id: string | null) => void;
  hoveredItemId: string | null;
  highlightedHotspotId: string | null;
  highlightedItemId: string | null;
  persistentScannedItemSet: Set<string>;
  persistentScannedHotspotSet: Set<string>;
  persistentScannedContainerSet: Set<string>;
  scannerActive: boolean;
  zoomOrigin: { x: number; y: number } | null;
  stageRef: React.RefObject<HTMLDivElement | null>;
  paused?: boolean;
}

export function DepthPlaneContainer({
  plane,
  smoothX,
  smoothY,
  uniformScale,
  parallaxDisabled,
  entryDolly = false,
  prefersReducedMotion,
  stage,
  maxStage,
  globalCrossfadeOpacity,
  visualConfig,
  planeItems,
  planeHotspots,
  planeContainers,
  planeSecretVaults,
  unlockedSecretSet,
  completedSecretSet,
  onSecretVaultClick,
  itemsById,
  collectedSet,
  openContainerSet,
  onToggleContainer,
  getStatus,
  onHotspotClick,
  hoveredId,
  setHoveredId,
  hoveredItemId,
  highlightedHotspotId,
  highlightedItemId,
  persistentScannedItemSet,
  persistentScannedHotspotSet,
  persistentScannedContainerSet,
  scannerActive,
  zoomOrigin,
  stageRef,
  paused = false,
}: DepthPlaneContainerProps) {
  const svgIdPrefix = useId().replace(/:/g, '');
  const hasPlayedEntryRef = useRef(false);

  const initialEntryScale = useMemo(
    () =>
      entryDolly && !prefersReducedMotion
        ? computeRoomEntryDollyStartScale(plane.depth, uniformScale)
        : 1,
    // Compute only once at mount so later viewport resizes do not replay the entry dolly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const entryScale = useMotionValue(initialEntryScale);

  useEffect(() => {
    if (!entryDolly || prefersReducedMotion) {
      entryScale.set(1);
      return;
    }
    if (hasPlayedEntryRef.current) return;
    hasPlayedEntryRef.current = true;
    const startScale = computeRoomEntryDollyStartScale(plane.depth, uniformScale);
    if (startScale >= 0.999) {
      entryScale.set(1);
      return;
    }
    entryScale.set(startScale);
    const controls = animate(entryScale, 1, {
      delay: 0.04,
      duration: 1.25,
      ease: [0.22, 0.61, 0.36, 1],
    });
    return () => {
      controls.stop();
    };
  }, [entryDolly, prefersReducedMotion, plane.depth, uniformScale, entryScale]);

  const x = useTransform(smoothX, (nx) =>
    parallaxDisabled ? 0 : computeLayerOffset(nx, MULTI_PLANE_MAX_SHIFT_X, plane.depth)
  );
  const y = useTransform(smoothY, (ny) =>
    parallaxDisabled ? 0 : computeLayerOffset(ny, MULTI_PLANE_MAX_SHIFT_Y, plane.depth)
  );
  const planeTransform = useTransform(
    [x, y, entryScale],
    ([lx, ly, ls]: number[]) =>
      Math.abs(ls - 1) > 0.0002
        ? `translate3d(${lx}px, ${ly}px, 0) scale(${ls})`
        : `translate3d(${lx}px, ${ly}px, 0)`
  );

  const isDecorativeFore = plane.id === 'fore';
  const planeRevealMasks = useMemo(
    () =>
      visualConfig.revealMasks.filter((m) =>
        isDecorativeFore
          ? m.layers?.includes('fore') ?? false
          : !m.layers || m.layers.includes(plane.id)
      ),
    [visualConfig.revealMasks, plane.id, isDecorativeFore]
  );
  const planeEffects = useMemo(
    () =>
      visualConfig.ambientEffects.filter((e) => (e.layer ?? 'far') === plane.id),
    [visualConfig.ambientEffects, plane.id]
  );
  const planeSpriteVfx = useMemo(
    () =>
      (visualConfig.spriteVfx ?? []).filter((e) => e.layer === plane.id),
    [visualConfig.spriteVfx, plane.id]
  );
  const planeDustZones = useMemo(
    () =>
      (visualConfig.dustZones ?? []).filter((z) => z.layer === plane.id),
    [visualConfig.dustZones, plane.id]
  );
  const planeBeacons = useMemo(
    () => visualConfig.beacons.filter((b) => (b.layer ?? 'far') === plane.id),
    [visualConfig.beacons, plane.id]
  );
  const planeMaskGlows = useMemo(
    () =>
      visualConfig.revealMasks.filter(
        (m) => m.glow && (m.glow.layer ?? 'far') === plane.id
      ),
    [visualConfig.revealMasks, plane.id]
  );
  const isCoarsePointer =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  const activeScale = parallaxDisabled ? 1 : uniformScale;
  const overscanPct = activeScale * 100;
  const offsetPct = -((activeScale - 1) * 50);
  const isFullyStabilized = globalCrossfadeOpacity >= 0.99;
  const shouldMountGlobalStabilized = globalCrossfadeOpacity > 0 || stage > 0;
  const activeRevealMasks = isFullyStabilized
    ? []
    : planeRevealMasks.filter((mask) => stage >= mask.minStage);
  const holoMode = resolveHoloAnimationMode(
    visualConfig.animatedLayers?.[plane.id],
    isFullyStabilized,
    prefersReducedMotion
  );
  const planeAnimClass =
    holoMode === 'alert'
      ? 'room-holo-alert'
      : holoMode === 'calm'
        ? 'room-holo-float'
        : '';

  return (
    <motion.div
      data-parallax-layer={plane.id}
      data-depth={plane.depth}
      data-holo-mode={holoMode !== 'none' ? holoMode : undefined}
      style={{
        transform: planeTransform,
        transformOrigin: '50% 50%',
        backfaceVisibility: 'hidden',
        width: `${overscanPct}%`,
        height: `${overscanPct}%`,
        left: `${offsetPct}%`,
        top: `${offsetPct}%`,
      }}
      className={`absolute pointer-events-none ${LAYER_Z_INDEX[plane.id]}${paused ? ' room-animations-paused' : ''}`}
    >
      {/* Plane Imagery (optionally wrapped with continuous holographic breathing + alert flicker/glitch motion) */}
      <div className={`absolute inset-0 w-full h-full pointer-events-none ${planeAnimClass}`}>
        {/* Base Alert Plane Image (prioritized when room is in alert; deprioritized when fully stabilized) */}
        <img
          src={plane.alertSrc}
          alt={plane.id === 'far' ? visualConfig.altText : ''}
          aria-hidden={plane.id === 'far' ? undefined : true}
          decoding="async"
          fetchPriority={isFullyStabilized ? 'low' : 'high'}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
          draggable={false}
        />

        {/* Alert Hologram FX: brief chromatic horizontal micro-glitches + luminous wireframe scanline (desktop only to spare tablet VRAM) */}
        {holoMode === 'alert' && !isCoarsePointer && (
          <>
            <img
              src={plane.alertSrc}
              alt=""
              aria-hidden="true"
              decoding="async"
              data-holo-fx="glitch-cyan"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none room-holo-glitch-cyan"
              draggable={false}
            />
            <img
              src={plane.alertSrc}
              alt=""
              aria-hidden="true"
              decoding="async"
              data-holo-fx="glitch-crimson"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none room-holo-glitch-crimson"
              draggable={false}
            />
            <img
              src={plane.alertSrc}
              alt=""
              aria-hidden="true"
              decoding="async"
              data-holo-fx="scanline"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none room-holo-scanline"
              draggable={false}
            />
          </>
        )}

        {/* Global Atmosphere Crossfade on this Depth Plane (mounted only once needed so alert planes load with zero contention) */}
        <AnimatePresence initial={false}>
          {shouldMountGlobalStabilized && (
            <motion.div
              key={`global-stab-${plane.id}`}
              aria-hidden="true"
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: globalCrossfadeOpacity }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 1, ease: 'easeOut' }}
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              <img
                src={plane.stabilizedSrc}
                alt=""
                decoding="async"
                fetchPriority={isFullyStabilized ? 'high' : 'auto'}
                className="absolute inset-0 w-full h-full object-cover select-none"
                draggable={false}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Progressive Localized Zone Reveals (only mounted while active & before 100% global crossfade covers them) */}
        <AnimatePresence initial={false}>
          {activeRevealMasks.map((mask) => (
            <motion.div
              key={`mask-${plane.id}-${mask.minStage}-${mask.maskImage}`}
              aria-hidden="true"
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 1, ease: 'easeOut' }}
              style={{
                maskImage: mask.maskImage,
                WebkitMaskImage: mask.maskImage,
              }}
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              <img
                src={plane.stabilizedSrc}
                alt=""
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover select-none"
                draggable={false}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Reveal Glows Welded to this Depth Plane (Pseudo-HDR additive bloom) */}
      {planeMaskGlows.map((mask, idx) =>
        mask.glow ? (
          <div
            key={`glow-${plane.id}-${idx}`}
            style={{
              left: mask.glow.left,
              top: mask.glow.top,
              opacity: stage >= mask.minStage ? 1 : 0,
            }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 ${mask.glow.sizeClass} rounded-full ${mask.glow.colorClass} blur-2xl mix-blend-screen transition-opacity duration-1000 pointer-events-none`}
          />
        ) : null
      )}

      {/* WebGL Flow-Map Water Animation inside Painted Glass Tubes (underneath exterior RoomVfxLayer drops at z-14) */}
      {visualConfig.waterFlow && visualConfig.waterFlow.layer === plane.id && (
        <PipeWaterFlowLayer
          plane={plane}
          config={visualConfig.waterFlow}
          stage={stage}
          reducedMotion={prefersReducedMotion}
          paused={paused}
        />
      )}

      {/* Painted GPU/CSS Sprite VFX Welded to this Depth Plane */}
      {planeSpriteVfx.length > 0 && (
        <RoomVfxLayer
          planeId={plane.id}
          emitters={planeSpriteVfx}
          stage={stage}
          reducedMotion={prefersReducedMotion}
          paused={paused}
        />
      )}

      {/* Pure Canvas Suspended Dust Motes Welded to this Depth Plane (outside holo glitch wrapper) */}
      {planeDustZones.length > 0 && (
        <RoomDustLayer
          planeId={plane.id}
          zones={planeDustZones}
          isStabilized={isFullyStabilized}
          reducedMotion={prefersReducedMotion}
          paused={paused}
        />
      )}

      {/* Ambient Steam / Sunray Effects Welded to this Depth Plane */}
      {!prefersReducedMotion && planeEffects.length > 0 && (
        <div className="absolute inset-0 pointer-events-none">
          {planeEffects.map((effect, idx) => {
            let effectOpacity = 1;
            if (effect.fadeOutAtStage !== undefined) {
              if (stage >= effect.fadeOutAtStage) effectOpacity = 0;
              else if (stage === effect.fadeOutAtStage - 1) effectOpacity = 0.8;
            }
            if (effect.fadeInAtStage !== undefined) {
              effectOpacity = stage >= effect.fadeInAtStage ? 0.9 : 0;
            }

            return (
              <div
                key={`fx-${plane.id}-${idx}`}
                style={{
                  left: effect.left,
                  top: effect.top,
                  opacity: effectOpacity,
                  animationDelay: effect.delay,
                  animationDuration: effect.duration,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 ${effect.sizeClass} rounded-full transition-opacity duration-1000 ${
                  effect.kind === 'sunray'
                    ? 'bg-[radial-gradient(circle,rgba(253,224,71,0.28)_0%,rgba(52,211,153,0.14)_45%,transparent_72%)] blur-2xl mix-blend-screen animate-pulse'
                    : 'bg-[radial-gradient(circle,rgba(241,245,249,0.34)_0%,rgba(226,232,240,0.14)_45%,transparent_72%)] blur-md animate-steam-rise'
                }`}
              />
            );
          })}
        </div>
      )}

      {/* Dynamic Status Beacons Welded to this Depth Plane (Additive Bloom) */}
      {planeBeacons.map((beacon, idx) => {
        const isResolved = stage >= beacon.resolveAtStage;
        const resolvedClass = beacon.resolvedClass ?? 'bg-emerald-400/50';
        const alertBase = beacon.alertClass ?? 'bg-rose-500/55';
        const alertAnim =
          !isResolved && beacon.pulseOnAlert !== false && !prefersReducedMotion
            ? 'animate-pulse'
            : '';
        return (
          <div
            key={`beacon-${plane.id}-${idx}`}
            style={{ left: beacon.left, top: beacon.top }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 ${beacon.sizeClass} rounded-full blur-xl mix-blend-screen pointer-events-none transition-colors duration-1000 ${
              isResolved ? resolvedClass : `${alertBase} ${alertAnim}`
            }`}
          />
        );
      })}

      {!isDecorativeFore && (
      <>
      {/* Interactive Openable Scene Containers (e.g., Desk Drawer) Welded to this Depth Plane */}
      <LayerInteractiveContainers
        containers={planeContainers}
        openContainerSet={openContainerSet}
        collectedSet={collectedSet}
        hoveredId={hoveredId}
        setHoveredId={setHoveredId}
        highlightedHotspotId={highlightedHotspotId}
        persistentScannedContainerSet={persistentScannedContainerSet}
        scannerActive={scannerActive}
        stage={stage}
        maxStage={maxStage}
        isFullyStabilized={isFullyStabilized}
        prefersReducedMotion={prefersReducedMotion}
        onToggleContainer={onToggleContainer}
      />

      {/* Inverted Collectible Scene Props Welded to this Depth Plane */}
      <LayerSceneProps
        items={planeItems}
        collectedSet={collectedSet}
        openContainerSet={openContainerSet}
        hoveredItemId={hoveredItemId}
        highlightedItemId={highlightedItemId}
        persistentScannedItemSet={persistentScannedItemSet}
        scannerActive={scannerActive}
        isStabilized={stage >= maxStage}
        prefersReducedMotion={prefersReducedMotion}
      />

      {/* Hidden Architectural Secret Recesses Welded to this Depth Plane (zero pasted sprites) */}
      {planeSecretVaults.map((vault) => {
        const vaultKey = `vault:${vault.id}`;
        const isCompleted = completedSecretSet.has(vault.id);
        const isUnlocked = isCompleted || unlockedSecretSet.has(vault.id);
        const isSonarPinged = highlightedHotspotId === vaultKey;
        const vaultLabel = isCompleted
          ? vault.completedLabel
          : isUnlocked
          ? vault.unlockedLabel
          : vault.hiddenLabel;
        const vaultSub = isCompleted
          ? vault.completedSubtitle
          : isUnlocked
          ? vault.unlockedSubtitle
          : vault.hiddenSubtitle;

        return (
          <React.Fragment key={`secret-vault-${vault.id}`}>
            {/* Borderless atmospheric cue: silent on hover, soft amber radar pulse only on Sonde anomaly ping */}
            {isSonarPinged && (
              <div
                aria-hidden="true"
                data-secret-vault-cue={vault.id}
                data-secret-vault-sonar="true"
                style={{
                  left: `${vault.left}%`,
                  top: `${vault.top}%`,
                  width: `${vault.width}%`,
                  height: `${vault.height}%`,
                }}
                className="absolute pointer-events-none select-none z-[16] flex items-center justify-center"
              >
                <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.22)_0%,rgba(245,158,11,0.06)_48%,transparent_72%)]" />
                <span
                  className={`w-10 h-10 rounded-full border-2 border-amber-300/85 shadow-[0_0_18px_rgba(251,191,36,0.55)] ${
                    prefersReducedMotion ? '' : 'animate-ping'
                  }`}
                />
                <span className="absolute w-3 h-3 rotate-45 rounded-[2px] bg-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.95)]" />
              </div>
            )}

            <button
              type="button"
              data-secret-vault-id={vault.id}
              data-secret-vault-state={
                isCompleted ? 'completed' : isUnlocked ? 'unlocked' : 'locked'
              }
              aria-label={`${vaultLabel} (${vaultSub})`}
              onClick={(e) => {
                e.stopPropagation();
                setHoveredId(null);
                onSecretVaultClick?.(vault);
              }}
              onPointerEnter={(e) => {
                if (e.pointerType !== 'mouse') return;
                setHoveredId(vaultKey);
                soundManager.playHotspotHover();
              }}
              onPointerLeave={(e) => {
                if (e.pointerType !== 'mouse') return;
                setHoveredId(null);
              }}
              onFocus={(e) => {
                if (e.currentTarget.matches(':focus-visible')) {
                  setHoveredId(vaultKey);
                }
              }}
              onBlur={() => setHoveredId(null)}
              style={{
                left: `${vault.left}%`,
                top: `${vault.top}%`,
                width: `${vault.width}%`,
                height: `${vault.height}%`,
              }}
              className="pointer-events-auto absolute z-[24] rounded-xl cursor-pointer bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/85"
            />
          </React.Fragment>
        );
      })}

      {/* Physical Multi-State Hardware Screen Sprites Welded to this Depth Plane */}
      {planeHotspots.map((hotspot) => {
        const screens = hotspot.screenStates;
        if (!screens) return null;
        const status = getStatus(hotspot);
        const isHovered = hoveredId === hotspot.id;
        const isHighlighted = highlightedHotspotId === hotspot.id;
        const isPersistentScanned =
          persistentScannedHotspotSet.has(hotspot.id) && status !== 'collected';
        const isScanTarget =
          scannerActive &&
          status !== 'completed' &&
          status !== 'collected' &&
          status !== 'locked';
        const isEngaged =
          !zoomOrigin &&
          (isHovered || isHighlighted || isScanTarget || isPersistentScanned);
        const screenState = resolveInteractiveScreenState(status, isEngaged);
        const transitionClass = prefersReducedMotion
          ? ''
          : 'transition-opacity duration-200 ease-out';
        const glowTransitionClass =
          prefersReducedMotion || zoomOrigin
            ? ''
            : 'transition-opacity duration-300 ease-out';
        const quad = hotspot.hoverScreenQuad;
        const svgQuad = quad
          ? buildCoverAlignedSvgQuad(
              quad.points,
              quad.sourceAspectRatio,
              quad.cornerRadius
            )
          : null;
        const safeHotspotId = hotspot.id.replace(/[^a-zA-Z0-9_-]/g, '-');
        const deskReflection = hotspot.deskReflection
          ? buildCoverAlignedDeskReflection(
              hotspot.deskReflection,
              quad?.sourceAspectRatio
            )
          : null;
        const scatterClipId = `${svgIdPrefix}-refl-scatter-clip-${safeHotspotId}`;
        const scatterGradId = `${svgIdPrefix}-refl-scatter-grad-${safeHotspotId}`;
        const scatterMaskId = `${svgIdPrefix}-refl-scatter-mask-${safeHotspotId}`;
        const scatterFilterId = `${svgIdPrefix}-refl-scatter-filter-${safeHotspotId}`;
        const sharpClipId = `${svgIdPrefix}-refl-sharp-clip-${safeHotspotId}`;
        const sharpGradId = `${svgIdPrefix}-refl-sharp-grad-${safeHotspotId}`;
        const sharpMaskId = `${svgIdPrefix}-refl-sharp-mask-${safeHotspotId}`;
        const sharpFilterId = `${svgIdPrefix}-refl-sharp-filter-${safeHotspotId}`;
        const ambientGlassId = `${svgIdPrefix}-ambient-glass-${safeHotspotId}`;

        const reflectionSrc =
          status === 'locked'
            ? screens.lockedHoverSrc
            : status === 'completed'
              ? screens.completedSrc
              : screens.activeSrc;
        const scatterOpacity = screenState === 'off' ? 0 : 0.34;
        const sharpOpacity =
          screenState === 'alert'
            ? 0.82
            : screenState === 'active'
              ? 0.8
              : screenState === 'completed'
                ? 0.78
                : 0;

        return (
          <div
            key={`screen-visual-${hotspot.id}`}
            aria-hidden="true"
            data-screen-visual={hotspot.id}
            data-screen-state={screenState}
            className="absolute inset-0 pointer-events-none select-none z-[15]"
          >
            {/* Real perspective-mirrored brushed-steel reflection: tightly-bounded SVG filters on desktop, filter-free sharp reflection on coarse pointers */}
            {deskReflection && !isCoarsePointer && (
              <>
                <svg
                  viewBox={deskReflection.viewBox}
                  preserveAspectRatio={deskReflection.preserveAspectRatio}
                  style={{
                    mixBlendMode: 'screen',
                    opacity: scatterOpacity,
                  }}
                  className={`absolute inset-0 w-full h-full pointer-events-none ${glowTransitionClass}`}
                  data-screen-reflection="scatter"
                >
                  <defs>
                    <filter
                      id={scatterFilterId}
                      filterUnits="userSpaceOnUse"
                      colorInterpolationFilters="sRGB"
                      x={deskReflection.filterBounds.x}
                      y={deskReflection.filterBounds.y}
                      width={deskReflection.filterBounds.width}
                      height={deskReflection.filterBounds.height}
                    >
                      <feGaussianBlur stdDeviation="0.52" />
                      <feColorMatrix type="saturate" values="1.1" />
                    </filter>
                    <clipPath id={scatterClipId}>
                      <polygon points={deskReflection.clipPolygonPoints} />
                    </clipPath>
                    <linearGradient
                      id={scatterGradId}
                      x1={deskReflection.fadeLine.x1}
                      y1={deskReflection.fadeLine.y1}
                      x2={deskReflection.fadeLine.x2}
                      y2={deskReflection.fadeLine.y2}
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop offset="0%" stopColor="white" stopOpacity="0.85" />
                      <stop offset="55%" stopColor="white" stopOpacity="0.42" />
                      <stop offset="100%" stopColor="white" stopOpacity="0.06" />
                    </linearGradient>
                    <mask
                      id={scatterMaskId}
                      maskUnits="userSpaceOnUse"
                      x="0"
                      y="0"
                      width="100"
                      height={deskReflection.viewBoxHeight}
                    >
                      <rect
                        x="0"
                        y="0"
                        width="100"
                        height={deskReflection.viewBoxHeight}
                        fill={`url(#${scatterGradId})`}
                      />
                    </mask>
                  </defs>
                  <g filter={`url(#${scatterFilterId})`}>
                    <g clipPath={`url(#${scatterClipId})`}>
                      <g mask={`url(#${scatterMaskId})`}>
                        <image
                          href={reflectionSrc}
                          x="0"
                          y="0"
                          width="100"
                          height={deskReflection.viewBoxHeight}
                          preserveAspectRatio="none"
                          transform={deskReflection.matrixTransform}
                          opacity="1"
                        />
                      </g>
                    </g>
                  </g>
                </svg>

                <svg
                  viewBox={deskReflection.viewBox}
                  preserveAspectRatio={deskReflection.preserveAspectRatio}
                  style={{
                    mixBlendMode: 'screen',
                    opacity: sharpOpacity,
                  }}
                  className={`absolute inset-0 w-full h-full pointer-events-none ${glowTransitionClass}`}
                  data-screen-reflection="sharp"
                >
                  <defs>
                    <filter
                      id={sharpFilterId}
                      filterUnits="userSpaceOnUse"
                      colorInterpolationFilters="sRGB"
                      x={deskReflection.filterBounds.x}
                      y={deskReflection.filterBounds.y}
                      width={deskReflection.filterBounds.width}
                      height={deskReflection.filterBounds.height}
                    >
                      <feGaussianBlur stdDeviation="0.16" />
                      <feColorMatrix type="saturate" values="1.15" />
                    </filter>
                    <clipPath id={sharpClipId}>
                      <polygon points={deskReflection.clipPolygonPoints} />
                    </clipPath>
                    <linearGradient
                      id={sharpGradId}
                      x1={deskReflection.fadeLine.x1}
                      y1={deskReflection.fadeLine.y1}
                      x2={deskReflection.fadeLine.x2}
                      y2={deskReflection.fadeLine.y2}
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop offset="0%" stopColor="white" stopOpacity="0.82" />
                      <stop offset="45%" stopColor="white" stopOpacity="0.52" />
                      <stop offset="85%" stopColor="white" stopOpacity="0.24" />
                      <stop offset="100%" stopColor="white" stopOpacity="0.08" />
                    </linearGradient>
                    <mask
                      id={sharpMaskId}
                      maskUnits="userSpaceOnUse"
                      x="0"
                      y="0"
                      width="100"
                      height={deskReflection.viewBoxHeight}
                    >
                      <rect
                        x="0"
                        y="0"
                        width="100"
                        height={deskReflection.viewBoxHeight}
                        fill={`url(#${sharpGradId})`}
                      />
                    </mask>
                  </defs>
                  <g filter={`url(#${sharpFilterId})`}>
                    <g clipPath={`url(#${sharpClipId})`}>
                      <g mask={`url(#${sharpMaskId})`}>
                        <image
                          href={reflectionSrc}
                          x="0"
                          y="0"
                          width="100"
                          height={deskReflection.viewBoxHeight}
                          preserveAspectRatio="none"
                          transform={deskReflection.matrixTransform}
                          opacity="1"
                        />
                      </g>
                    </g>
                  </g>
                </svg>
              </>
            )}

            {deskReflection && isCoarsePointer && sharpOpacity > 0 && (
              <svg
                viewBox={deskReflection.viewBox}
                preserveAspectRatio={deskReflection.preserveAspectRatio}
                style={{
                  mixBlendMode: 'screen',
                  opacity: sharpOpacity,
                }}
                className={`absolute inset-0 w-full h-full pointer-events-none ${glowTransitionClass}`}
                data-screen-reflection="sharp"
              >
                <defs>
                  <clipPath id={sharpClipId}>
                    <polygon points={deskReflection.clipPolygonPoints} />
                  </clipPath>
                  <linearGradient
                    id={sharpGradId}
                    x1={deskReflection.fadeLine.x1}
                    y1={deskReflection.fadeLine.y1}
                    x2={deskReflection.fadeLine.x2}
                    y2={deskReflection.fadeLine.y2}
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="white" stopOpacity="0.82" />
                    <stop offset="45%" stopColor="white" stopOpacity="0.52" />
                    <stop offset="85%" stopColor="white" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="white" stopOpacity="0.08" />
                  </linearGradient>
                  <mask
                    id={sharpMaskId}
                    maskUnits="userSpaceOnUse"
                    x="0"
                    y="0"
                    width="100"
                    height={deskReflection.viewBoxHeight}
                  >
                    <rect
                      x="0"
                      y="0"
                      width="100"
                      height={deskReflection.viewBoxHeight}
                      fill={`url(#${sharpGradId})`}
                    />
                  </mask>
                </defs>
                <g clipPath={`url(#${sharpClipId})`}>
                  <g mask={`url(#${sharpMaskId})`}>
                    <image
                      href={reflectionSrc}
                      x="0"
                      y="0"
                      width="100"
                      height={deskReflection.viewBoxHeight}
                      preserveAspectRatio="none"
                      transform={deskReflection.matrixTransform}
                      opacity="1"
                    />
                  </g>
                </g>
              </svg>
            )}

            {/* Always-mounted standby chassis so cross-fades never reveal a blank frame */}
            <img
              src={screens.offSrc}
              alt=""
              draggable={false}
              decoding="sync"
              className="absolute inset-0 w-full h-full object-cover"
            />
            {/* Mount only the single state sprite relevant to the current hotspot status */}
            {status === 'locked' && (
              <img
                src={screens.lockedHoverSrc}
                alt=""
                draggable={false}
                decoding="sync"
                className={`absolute inset-0 w-full h-full object-cover ${transitionClass} ${
                  screenState === 'alert' ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )}
            {status !== 'locked' && status !== 'completed' && (
              <img
                src={screens.activeSrc}
                alt=""
                draggable={false}
                decoding="sync"
                className={`absolute inset-0 w-full h-full object-cover ${transitionClass} ${
                  screenState === 'active' ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )}
            {status === 'completed' && (
              <img
                src={screens.completedSrc}
                alt=""
                draggable={false}
                decoding="sync"
                className={`absolute inset-0 w-full h-full object-cover ${transitionClass} ${
                  screenState === 'completed' ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )}

            {/* Single unified soft diagonal glass sheen shared identically across all 4 screen states */}
            {svgQuad && (
              <svg
                viewBox={svgQuad.viewBox}
                preserveAspectRatio={svgQuad.preserveAspectRatio}
                style={{ mixBlendMode: 'screen' }}
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                <defs>
                  <linearGradient
                    id={ambientGlassId}
                    x1="15%"
                    y1="95%"
                    x2="88%"
                    y2="5%"
                    gradientUnits="objectBoundingBox"
                  >
                    <stop offset="0%" stopColor="#d8f0ff" stopOpacity="0" />
                    <stop offset="46%" stopColor="#d8f0ff" stopOpacity="0.015" />
                    <stop offset="76%" stopColor="#dff4ff" stopOpacity="0.07" />
                    <stop offset="100%" stopColor="#e8f7ff" stopOpacity="0.135" />
                  </linearGradient>
                </defs>
                <path d={svgQuad.pathD} fill={`url(#${ambientGlassId})`} />
              </svg>
            )}
          </div>
        );
      })}

      {/* Perspective-Locked Glass Screen Hover Overlays Welded to this Depth Plane */}
      {planeHotspots.map((hotspot) => {
        const quad = hotspot.hoverScreenQuad;
        if (!quad) return null;
        const status = getStatus(hotspot);
        const isHovered = hoveredId === hotspot.id;
        const isHighlighted = highlightedHotspotId === hotspot.id;
        const isPersistentScanned =
          persistentScannedHotspotSet.has(hotspot.id) && status !== 'collected';
        const isScanTarget =
          scannerActive &&
          status !== 'completed' &&
          status !== 'collected' &&
          status !== 'locked';
        const isEngaged =
          !zoomOrigin &&
          (isHovered || isHighlighted || isScanTarget || isPersistentScanned);
        const screenTone = resolveScreenHoverTone(status);
        const hasPhysicalStates = Boolean(hotspot.screenStates);
        const palette =
          screenTone === 'locked'
            ? {
                wash: hasPhysicalStates
                  ? 'rgba(251, 146, 60, 0.06)'
                  : 'rgba(251, 146, 60, 0.16)',
                sheenStops: [
                  { offset: '0%', color: 'rgb(251, 146, 60)', opacity: 0 },
                  { offset: '28%', color: 'rgb(251, 146, 60)', opacity: 0.06 },
                  { offset: '50%', color: 'rgb(253, 186, 116)', opacity: 0.36 },
                  { offset: '66%', color: 'rgb(244, 63, 94)', opacity: 0.18 },
                  { offset: '100%', color: 'rgb(244, 63, 94)', opacity: 0 },
                ],
                stroke: hasPhysicalStates
                  ? 'rgba(251, 146, 60, 0.62)'
                  : 'rgba(251, 146, 60, 0.88)',
                haloStroke: hasPhysicalStates
                  ? 'rgba(251, 146, 60, 0.18)'
                  : 'rgba(251, 146, 60, 0.26)',
              }
            : screenTone === 'completed'
              ? {
                  wash: hasPhysicalStates
                    ? 'rgba(16, 185, 129, 0.05)'
                    : 'rgba(16, 185, 129, 0.16)',
                  sheenStops: [
                    { offset: '0%', color: 'rgb(16, 185, 129)', opacity: 0 },
                    { offset: '28%', color: 'rgb(16, 185, 129)', opacity: 0.08 },
                    { offset: '50%', color: 'rgb(167, 243, 208)', opacity: 0.42 },
                    { offset: '72%', color: 'rgb(52, 211, 153)', opacity: 0.14 },
                    { offset: '100%', color: 'rgb(52, 211, 153)', opacity: 0 },
                  ],
                  stroke: hasPhysicalStates
                    ? 'rgba(52, 211, 153, 0.72)'
                    : 'rgba(52, 211, 153, 0.9)',
                  haloStroke: hasPhysicalStates
                    ? 'rgba(16, 185, 129, 0.18)'
                    : 'rgba(16, 185, 129, 0.26)',
                }
              : {
                  wash: hasPhysicalStates
                    ? 'rgba(34, 211, 238, 0.07)'
                    : 'rgba(34, 211, 238, 0.2)',
                  sheenStops: [
                    { offset: '0%', color: 'rgb(34, 211, 238)', opacity: 0 },
                    { offset: '26%', color: 'rgb(34, 211, 238)', opacity: 0.1 },
                    { offset: '50%', color: 'rgb(165, 243, 252)', opacity: 0.52 },
                    { offset: '74%', color: 'rgb(34, 211, 238)', opacity: 0.16 },
                    { offset: '100%', color: 'rgb(34, 211, 238)', opacity: 0 },
                  ],
                  stroke: hasPhysicalStates
                    ? 'rgba(103, 232, 249, 0.72)'
                    : 'rgba(103, 232, 249, 0.92)',
                  haloStroke: hasPhysicalStates
                    ? 'rgba(34, 211, 238, 0.2)'
                    : 'rgba(34, 211, 238, 0.26)',
                };

        const safeHotspotId = hotspot.id.replace(/[^a-zA-Z0-9_-]/g, '-');
        const scanPatternId = `${svgIdPrefix}-scan-${safeHotspotId}`;
        const sheenGradId = `${svgIdPrefix}-sheen-${safeHotspotId}`;
        const svgQuad = buildCoverAlignedSvgQuad(
          quad.points,
          quad.sourceAspectRatio,
          quad.cornerRadius
        );
        const scanPatternHeight = Number((0.36 * svgQuad.scaleY).toFixed(4));
        const scanBarY = Number((0.24 * svgQuad.scaleY).toFixed(4));
        const scanBarHeight = Number((0.12 * svgQuad.scaleY).toFixed(4));

        return (
          <div
            key={`screen-hover-${hotspot.id}`}
            aria-hidden="true"
            data-screen-hover={hotspot.id}
            data-screen-tone={screenTone}
            data-screen-active={isEngaged ? 'true' : 'false'}
            className={`absolute inset-0 pointer-events-none z-[18] ${
              zoomOrigin ? 'transition-none' : 'transition-opacity duration-200'
            } ${isEngaged ? 'opacity-100' : 'opacity-0'}`}
          >
            {/* Vector-locked glass interior: wash + LCD micro-scanlines + animated diagonal sheen (object-cover synced via xMidYMid slice) */}
            <svg
              viewBox={svgQuad.viewBox}
              preserveAspectRatio={svgQuad.preserveAspectRatio}
              style={{ mixBlendMode: 'screen' }}
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              <defs>
                <pattern
                  id={scanPatternId}
                  width="100"
                  height={scanPatternHeight}
                  patternUnits="userSpaceOnUse"
                >
                  <rect
                    x="0"
                    y={scanBarY}
                    width="100"
                    height={scanBarHeight}
                    fill="rgba(255,255,255,0.08)"
                  />
                </pattern>
                {!prefersReducedMotion && isEngaged && (
                  <linearGradient
                    id={sheenGradId}
                    x1="0"
                    y1="0"
                    x2="0.68"
                    y2="0.24"
                    gradientUnits="objectBoundingBox"
                  >
                    {palette.sheenStops.map((stop, idx) => (
                      <stop
                        key={idx}
                        offset={stop.offset}
                        stopColor={stop.color}
                        stopOpacity={stop.opacity}
                      />
                    ))}
                    <animateTransform
                      attributeName="gradientTransform"
                      type="translate"
                      values="-0.82 0;1.4 0"
                      dur="1.65s"
                      calcMode="spline"
                      keyTimes="0;1"
                      keySplines="0.22 0.85 0.32 1"
                      repeatCount="indefinite"
                    />
                  </linearGradient>
                )}
              </defs>

              <path
                d={svgQuad.pathD}
                fill={palette.wash}
                className={
                  !prefersReducedMotion && isEngaged && screenTone === 'locked'
                    ? 'room-screen-locked-pulse'
                    : undefined
                }
              />
              <path d={svgQuad.pathD} fill={`url(#${scanPatternId})`} />
              {!prefersReducedMotion && isEngaged && (
                <path d={svgQuad.pathD} fill={`url(#${sheenGradId})`} />
              )}
            </svg>

            {/* Razor-sharp perspective 4-corner glass bezel halo + hairline (object-cover synced, no CSS filter bbox) */}
            <svg
              viewBox={svgQuad.viewBox}
              preserveAspectRatio={svgQuad.preserveAspectRatio}
              className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
            >
              <path
                d={svgQuad.pathD}
                fill="none"
                stroke={palette.haloStroke}
                strokeWidth={hasPhysicalStates ? '3.2' : '4.2'}
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
              />
              <path
                d={svgQuad.pathD}
                fill="none"
                stroke={palette.stroke}
                strokeWidth={hasPhysicalStates ? '1.25' : '1.4'}
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        );
      })}

      {/* Interactive Hotspots Welded to this Depth Plane */}
      <HotspotButtonList
        hotspots={planeHotspots}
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
        renderLabels={false}
      />
      </>
      )}
    </motion.div>
  );
}
