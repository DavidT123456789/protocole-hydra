import React from 'react';
import { motion, useTransform, type MotionValue } from 'motion/react';
import type {
  HotspotStatus,
  InventoryItem,
  RoomDepthPlane,
  RoomHotspot,
  RoomInteractiveContainer,
} from '../../types';
import type { BonusMissionId } from '../../../components/BonusMissions';
import type { SecretVaultConfig } from '../../utils/secretVaultRules';
import { computeLayerOffset } from '../../utils/parallaxMath';
import {
  HotspotLabelPill,
  MULTI_PLANE_MAX_SHIFT_X,
  MULTI_PLANE_MAX_SHIFT_Y,
  getZoneTone,
} from './SceneStageHotspots';

export interface DepthPlaneTooltipLayerProps {
  plane: RoomDepthPlane;
  smoothX: MotionValue<number>;
  smoothY: MotionValue<number>;
  uniformScale: number;
  parallaxDisabled: boolean;
  planeHotspots: RoomHotspot[];
  planeContainers: RoomInteractiveContainer[];
  planeSecretVaults: SecretVaultConfig[];
  unlockedSecretSet: Set<BonusMissionId>;
  completedSecretSet: Set<BonusMissionId>;
  itemsById: Map<string, InventoryItem>;
  collectedSet: Set<string>;
  openContainerSet: Set<string>;
  getStatus: (hotspot: RoomHotspot) => HotspotStatus;
  hoveredId: string | null;
  highlightedHotspotId: string | null;
  scannerActive: boolean;
  zoomOrigin: { x: number; y: number } | null;
  stageRef: React.RefObject<HTMLDivElement | null>;
  stageLayoutKey: string;
  topCropRatio: number;
}

interface VisibleContainerEntry {
  container: RoomInteractiveContainer;
  isOpen: boolean;
  hasUncollectedItem: boolean;
  isHovered: boolean;
  isHighlighted: boolean;
}

interface VisibleHotspotEntry {
  hotspot: RoomHotspot;
  status: HotspotStatus;
  itemKind?: InventoryItem['kind'];
  isHovered: boolean;
  isHighlighted: boolean;
}

interface VisibleSecretVaultEntry {
  vault: SecretVaultConfig;
  isUnlocked: boolean;
  isCompleted: boolean;
  isSonarPinged: boolean;
}

interface DepthPlaneTooltipMotionOverlayProps {
  plane: RoomDepthPlane;
  smoothX: MotionValue<number>;
  smoothY: MotionValue<number>;
  uniformScale: number;
  parallaxDisabled: boolean;
  visibleContainers: VisibleContainerEntry[];
  visibleHotspots: VisibleHotspotEntry[];
  visibleSecretVaults: VisibleSecretVaultEntry[];
  hoveredId: string | null;
  stageRef: React.RefObject<HTMLDivElement | null>;
  stageLayoutKey: string;
  topCropRatio: number;
}

function DepthPlaneTooltipMotionOverlay({
  plane,
  smoothX,
  smoothY,
  uniformScale,
  parallaxDisabled,
  visibleContainers,
  visibleHotspots,
  visibleSecretVaults,
  hoveredId,
  stageRef,
  stageLayoutKey,
  topCropRatio,
}: DepthPlaneTooltipMotionOverlayProps) {
  const x = useTransform(smoothX, (nx) =>
    parallaxDisabled ? 0 : computeLayerOffset(nx, MULTI_PLANE_MAX_SHIFT_X, plane.depth)
  );
  const y = useTransform(smoothY, (ny) =>
    parallaxDisabled ? 0 : computeLayerOffset(ny, MULTI_PLANE_MAX_SHIFT_Y, plane.depth)
  );
  const transform = useTransform(
    [x, y],
    ([lx, ly]: number[]) => `translate3d(${lx}px, ${ly}px, 0)`
  );

  const hasHovered =
    hoveredId !== null &&
    (visibleHotspots.some((e) => e.hotspot.id === hoveredId) ||
      visibleContainers.some((e) => e.container.id === hoveredId) ||
      visibleSecretVaults.some((e) => `vault:${e.vault.id}` === hoveredId));
  const activeScale = parallaxDisabled ? 1 : uniformScale;
  const overscanPct = activeScale * 100;
  const offsetPct = -((activeScale - 1) * 50);

  return (
    <motion.div
      data-tooltip-layer={plane.id}
      style={{
        transform,
        backfaceVisibility: 'hidden',
        width: `${overscanPct}%`,
        height: `${overscanPct}%`,
        left: `${offsetPct}%`,
        top: `${offsetPct}%`,
      }}
      className={`absolute pointer-events-none ${
        hasHovered ? 'z-[37]' : 'z-[36]'
      }`}
    >
      {visibleContainers.map(
        ({ container, isOpen, hasUncollectedItem, isHovered, isHighlighted }) => {
          const hitbox = !isOpen
            ? container.closedHitbox
            : hasUncollectedItem
            ? container.openWithItemHitbox
            : container.openEmptyHitbox;
          const syntheticHotspot: RoomHotspot = {
            id: container.id,
            label: container.label,
            subtitle: isOpen ? container.openSubtitle : container.closedSubtitle,
            kind: 'item',
            layer: container.layer,
            x: hitbox.x,
            y: hitbox.y,
            width: hitbox.width,
            height: hitbox.height,
          };

          return (
            <div
              key={`tooltip-container-${container.id}`}
              style={{
                left: `${hitbox.x}%`,
                top: `${hitbox.y}%`,
                width: `${hitbox.width}%`,
                height: `${hitbox.height}%`,
              }}
              className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 ${
                isHovered ? 'z-30' : isHighlighted ? 'z-20' : 'z-10'
              }`}
            >
              <HotspotLabelPill
                hotspot={syntheticHotspot}
                stageRef={stageRef}
                stageLayoutKey={stageLayoutKey}
                topCropRatio={topCropRatio}
                planeDepth={plane.depth}
                parallaxDisabled={parallaxDisabled}
                parallaxX={x}
                parallaxY={y}
                pillClassName={
                  hasUncollectedItem && !isOpen
                    ? 'bg-[#0b0f16]/90 border-white/[0.22] text-slate-100'
                    : 'bg-[#0b0f16]/88 border-white/[0.14] text-slate-200'
                }
                subText={isOpen ? container.openSubtitle : container.closedSubtitle}
              />
            </div>
          );
        }
      )}
      {visibleHotspots.map(({ hotspot, status, itemKind, isHovered, isHighlighted }) => {
        const tone = getZoneTone(status, hotspot.kind, itemKind);

        return (
          <div
            key={`tooltip-${hotspot.id}`}
            style={{
              left: `${hotspot.x}%`,
              top: `${hotspot.y}%`,
              width: `${hotspot.width ?? 10}%`,
              height: `${hotspot.height ?? 12}%`,
            }}
            className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 ${
              isHovered ? 'z-30' : isHighlighted ? 'z-20' : 'z-10'
            }`}
          >
            <HotspotLabelPill
              hotspot={hotspot}
              stageRef={stageRef}
              stageLayoutKey={stageLayoutKey}
              topCropRatio={topCropRatio}
              planeDepth={plane.depth}
              parallaxDisabled={parallaxDisabled}
              parallaxX={x}
              parallaxY={y}
              pillClassName={tone.pill}
              subText={tone.subText}
            />
          </div>
        );
      })}
      {visibleSecretVaults.map(({ vault, isUnlocked, isCompleted, isSonarPinged }) => {
        const cx = vault.left + vault.width / 2;
        const cy = vault.top + vault.height / 2;
        const label = isCompleted
          ? vault.completedLabel
          : isUnlocked
          ? vault.unlockedLabel
          : isSonarPinged
          ? vault.sonarLabel
          : vault.hiddenLabel;
        const subText = isCompleted
          ? vault.completedSubtitle
          : isUnlocked
          ? vault.unlockedSubtitle
          : isSonarPinged
          ? vault.hiddenLabel
          : vault.hiddenSubtitle;
        const syntheticHotspot: RoomHotspot = {
          id: `vault:${vault.id}`,
          label,
          subtitle: subText,
          kind: 'item',
          layer: vault.layer,
          x: cx,
          y: cy,
          width: vault.width,
          height: vault.height,
        };
        const pillClassName = isCompleted
          ? 'bg-[#0b0f16]/90 border-emerald-300/28 text-emerald-100'
          : 'bg-[#0b0f16]/90 border-amber-300/30 text-amber-50';

        return (
          <div
            key={`tooltip-vault-${vault.id}`}
            style={{
              left: `${cx}%`,
              top: `${cy}%`,
              width: `${vault.width}%`,
              height: `${vault.height}%`,
            }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30"
          >
            <HotspotLabelPill
              hotspot={syntheticHotspot}
              stageRef={stageRef}
              stageLayoutKey={stageLayoutKey}
              topCropRatio={topCropRatio}
              planeDepth={plane.depth}
              parallaxDisabled={parallaxDisabled}
              parallaxX={x}
              parallaxY={y}
              pillClassName={pillClassName}
              subText={subText}
            />
          </div>
        );
      })}
    </motion.div>
  );
}

/**
 * Renders hotspot label pills in a dedicated top stacking layer (above far/mid/near planes)
 * while mirroring the exact parallax transform of their owning depth plane, so tooltips
 * never clip behind holograms or foreground surfaces. Unmounted completely when idle.
 */
export function DepthPlaneTooltipLayer({
  plane,
  smoothX,
  smoothY,
  uniformScale,
  parallaxDisabled,
  planeHotspots,
  planeContainers,
  planeSecretVaults,
  unlockedSecretSet,
  completedSecretSet,
  itemsById,
  collectedSet,
  openContainerSet,
  getStatus,
  hoveredId,
  highlightedHotspotId,
  scannerActive,
  zoomOrigin,
  stageRef,
  stageLayoutKey,
  topCropRatio,
}: DepthPlaneTooltipLayerProps) {
  if (
    (planeHotspots.length === 0 &&
      planeContainers.length === 0 &&
      planeSecretVaults.length === 0) ||
    zoomOrigin
  ) {
    return null;
  }

  const visibleContainers: VisibleContainerEntry[] = [];
  for (const container of planeContainers) {
    const isOpen = openContainerSet.has(container.id);
    const hasUncollectedItem = container.containedItemIds.some(
      (id) => !collectedSet.has(id)
    );
    const isHovered = hoveredId === container.id;
    const isHighlighted = highlightedHotspotId === container.id;
    const isScanTarget = scannerActive && !isOpen && hasUncollectedItem;
    if (isHovered || isHighlighted || isScanTarget) {
      visibleContainers.push({
        container,
        isOpen,
        hasUncollectedItem,
        isHovered,
        isHighlighted,
      });
    }
  }

  const visibleHotspots: VisibleHotspotEntry[] = [];
  for (const hotspot of planeHotspots) {
    if (hotspot.containedIn && !openContainerSet.has(hotspot.containedIn)) {
      continue;
    }
    const status = getStatus(hotspot);
    const itemDef =
      hotspot.kind === 'item' && hotspot.itemId
        ? itemsById.get(hotspot.itemId)
        : undefined;
    const isPhysicalRemovable = Boolean(itemDef?.sceneProp);
    if (status === 'collected' && isPhysicalRemovable) {
      continue;
    }
    const isHighlighted = highlightedHotspotId === hotspot.id;
    const isHovered = hoveredId === hotspot.id;
    const isExitReady =
      hotspot.kind === 'exit' && status === 'active-objective';
    const isScanTarget =
      scannerActive &&
      status !== 'completed' &&
      status !== 'collected' &&
      status !== 'locked';
    if (isHovered || isHighlighted || isScanTarget || isExitReady) {
      visibleHotspots.push({
        hotspot,
        status,
        itemKind: itemDef?.kind,
        isHovered,
        isHighlighted,
      });
    }
  }

  const visibleSecretVaults: VisibleSecretVaultEntry[] = [];
  for (const vault of planeSecretVaults) {
    const vaultKey = `vault:${vault.id}`;
    const isHovered = hoveredId === vaultKey;
    const isSonarPinged = highlightedHotspotId === vaultKey;
    if (isHovered || isSonarPinged) {
      const isCompleted = completedSecretSet.has(vault.id);
      const isUnlocked = isCompleted || unlockedSecretSet.has(vault.id);
      visibleSecretVaults.push({ vault, isUnlocked, isCompleted, isSonarPinged });
    }
  }

  if (
    visibleContainers.length === 0 &&
    visibleHotspots.length === 0 &&
    visibleSecretVaults.length === 0
  ) {
    return null;
  }

  return (
    <DepthPlaneTooltipMotionOverlay
      plane={plane}
      smoothX={smoothX}
      smoothY={smoothY}
      uniformScale={uniformScale}
      parallaxDisabled={parallaxDisabled}
      visibleContainers={visibleContainers}
      visibleHotspots={visibleHotspots}
      visibleSecretVaults={visibleSecretVaults}
      hoveredId={hoveredId}
      stageRef={stageRef}
      stageLayoutKey={stageLayoutKey}
      topCropRatio={topCropRatio}
    />
  );
}
