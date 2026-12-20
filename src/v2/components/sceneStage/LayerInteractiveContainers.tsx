import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { RoomInteractiveContainer } from '../../types';
import { EASE_OUT_EXPO } from '../../../utils/motion';
import { soundManager } from '../../../utils/soundManager';

export interface LayerInteractiveContainersProps {
  containers: RoomInteractiveContainer[];
  openContainerSet: Set<string>;
  collectedSet: Set<string>;
  hoveredId: string | null;
  setHoveredId: (id: string | null) => void;
  highlightedHotspotId: string | null;
  persistentScannedContainerSet: Set<string>;
  scannerActive: boolean;
  stage: number;
  maxStage: number;
  isFullyStabilized: boolean;
  prefersReducedMotion: boolean;
  onToggleContainer?: (containerId: string) => void;
}

/**
 * Renders interactive openable containers (e.g., desk drawer) welded to a depth plane,
 * sliding continuously inside a clipped cabinet aperture with diegetic color matching.
 */
export function LayerInteractiveContainers({
  containers,
  openContainerSet,
  collectedSet,
  hoveredId,
  setHoveredId,
  highlightedHotspotId,
  persistentScannedContainerSet,
  scannerActive,
  stage,
  maxStage,
  isFullyStabilized,
  prefersReducedMotion,
  onToggleContainer,
}: LayerInteractiveContainersProps) {
  if (containers.length === 0) return null;

  return (
    <>
      {containers.map((container) => {
        const isOpen = openContainerSet.has(container.id);
        const hasUncollectedItem = container.containedItemIds.some(
          (id) => !collectedSet.has(id)
        );
        const isHovered = hoveredId === container.id;
        const isCueActive =
          !isOpen &&
          hasUncollectedItem &&
          (highlightedHotspotId === container.id ||
            persistentScannedContainerSet.has(container.id) ||
            scannerActive);
        const isPeeking = !isOpen && (isHovered || isCueActive);
        const slideProgress = isOpen ? 1 : isPeeking ? container.peekProgress : 0;
        const openOffset = container.openOffsetPct ?? { x: 0, y: 0 };
        const slideX =
          container.closedOffsetPct.x +
          (openOffset.x - container.closedOffsetPct.x) * slideProgress;
        const slideY =
          container.closedOffsetPct.y +
          (openOffset.y - container.closedOffsetPct.y) * slideProgress;
        const isVisible = isOpen || isPeeking;
        const isContainerStabilized =
          isFullyStabilized || stage >= (container.stabilizedMinStage ?? maxStage);
        const restFilter =
          (isContainerStabilized && container.stabilizedColorMatchFilter) ||
          container.colorMatchFilter ||
          'none';
        const drawerFilter = restFilter;
        const visibilityTransition = prefersReducedMotion
          ? { duration: 0 }
          : isVisible
          ? { duration: 0.04, ease: 'easeOut' as const }
          : { duration: 0.06, delay: 0.14, ease: 'easeIn' as const };
        const slideDuration = isOpen ? 0.24 : 0.2;
        const hitbox = !isOpen
          ? container.closedHitbox
          : hasUncollectedItem
          ? container.openWithItemHitbox
          : container.openEmptyHitbox;

        return (
          <React.Fragment key={`container-${container.id}`}>
            {/* Neutral dark cabinet cavity shadow masking the static closed drawer painted behind */}
            {container.cavityClipPath && (
              <motion.div
                aria-hidden="true"
                initial={false}
                animate={{ opacity: isVisible ? 1 : 0 }}
                transition={visibilityTransition}
                style={{
                  clipPath: container.cavityClipPath,
                  WebkitClipPath: container.cavityClipPath,
                  background:
                    'linear-gradient(180deg, #050708 0%, #090d0f 55%, #0d1215 100%)',
                }}
                className="absolute inset-0 pointer-events-none select-none z-[11]"
              />
            )}

            {/* Fixed cabinet aperture portal clipping the sliding drawer to the desk opening */}
            <div
              aria-hidden="true"
              style={{
                clipPath: container.apertureClipPath,
                WebkitClipPath: container.apertureClipPath,
              }}
              className="absolute inset-0 pointer-events-none select-none z-[12]"
            >
              <AnimatePresence initial={false}>
                {isVisible && (
                  <motion.div
                    key={`container-open-${container.id}`}
                    initial={{
                      x: `${container.closedOffsetPct.x}%`,
                      y: `${container.closedOffsetPct.y}%`,
                      opacity: 0,
                    }}
                    animate={{
                      x: `${slideX}%`,
                      y: `${slideY}%`,
                      opacity: 1,
                    }}
                    exit={{
                      x: `${container.closedOffsetPct.x}%`,
                      y: `${container.closedOffsetPct.y}%`,
                      opacity: 0,
                    }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : {
                            x: { duration: slideDuration, ease: EASE_OUT_EXPO },
                            y: { duration: slideDuration, ease: EASE_OUT_EXPO },
                            opacity: visibilityTransition,
                          }
                    }
                    className="absolute inset-0 w-full h-full pointer-events-none select-none"
                  >
                    <img
                      data-container-open-visual={container.id}
                      src={container.openPlaneSrc}
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      decoding="async"
                      style={{
                        filter: drawerFilter,
                        transform: container.spriteTransform,
                        transformOrigin: container.spriteTransformOrigin,
                      }}
                      className={`absolute inset-0 w-full h-full object-cover pointer-events-none select-none ${
                        isCueActive && !isHovered && !prefersReducedMotion ? 'animate-pulse' : ''
                      }`}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Interactive Toggle Button for Drawer Open / Close */}
            <button
              type="button"
              data-container-id={container.id}
              data-container-open={isOpen ? 'true' : 'false'}
              aria-expanded={isOpen}
              aria-label={`${container.label} (${
                isOpen ? container.openSubtitle : container.closedSubtitle
              })`}
              onClick={(e) => {
                e.stopPropagation();
                onToggleContainer?.(container.id);
              }}
              onPointerEnter={(e) => {
                if (e.pointerType !== 'mouse') return;
                setHoveredId(container.id);
                soundManager.playHotspotHover();
              }}
              onPointerLeave={(e) => {
                if (e.pointerType !== 'mouse') return;
                setHoveredId(null);
              }}
              onFocus={(e) => {
                if (e.currentTarget.matches(':focus-visible')) {
                  setHoveredId(container.id);
                }
              }}
              onBlur={() => setHoveredId(null)}
              style={{
                left: `${hitbox.x}%`,
                top: `${hitbox.y}%`,
                width: `${hitbox.width}%`,
                height: `${hitbox.height}%`,
              }}
              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 rounded-xl cursor-pointer z-20 bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/80"
            />
          </React.Fragment>
        );
      })}
    </>
  );
}
