import type { DepthLayerId } from '../types';
import { computeObjectCoverRect } from './smokePlumeMath';

export const MAX_SHADER_TUBES = 8;

export interface PipeGlassTubeConfig {
  id: string;
  /** Normalized [0..1] X of inner left glass edge at top flange */
  xLeftTop: number;
  /** Normalized [0..1] X of inner right glass edge at top flange */
  xRightTop: number;
  /** Normalized [0..1] X of inner left glass edge at bottom flange */
  xLeftBottom: number;
  /** Normalized [0..1] X of inner right glass edge at bottom flange */
  xRightBottom: number;
  /** Normalized [0..1] Y of inner underside of top steel flange at tube edges */
  yTop: number;
  /** Normalized [0..1] Y of inner top rim of bottom steel flange at tube edges */
  yBottom: number;
  /** Elliptical arch delta in normalized Y at tube center vs edges (positive = bowed downward, negative = upward) */
  topArch: number;
  /** Elliptical arch delta in normalized Y at tube center vs edges (positive = bowed downward, negative = upward) */
  bottomArch: number;
  /** Normalized [0..1] water crest height measured upward from tube bottom (alert state) */
  meniscusY: number;
  /** Relative flow speed multiplier for this tube */
  speed: number;
  /** Deterministic phase offset in radians/seconds so adjacent tubes are desynchronized */
  phase: number;
  /** Relative turbulence / lateral eddy amplitude multiplier */
  turbulence: number;
}

export interface RoomWaterFlowConfig {
  layer: DepthLayerId;
  sourceWidth: number;
  sourceHeight: number;
  stabilizeAtStage: number;
  tubes: readonly PipeGlassTubeConfig[];
}

export interface NormalizedBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface CanvasBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PackedTubeUniforms {
  count: number;
  /** Length = MAX_SHADER_TUBES * 4: [xLeftTop, xRightTop, xLeftBottom, xRightBottom] in crop UV [0..1] */
  xRects: Float32Array;
  /** Length = MAX_SHADER_TUBES * 4: [yTop, yBottom, topArch, bottomArch] in crop UV [0..1] */
  yGeom: Float32Array;
  /** Length = MAX_SHADER_TUBES * 4: [meniscusY, speed, phase, turbulence] */
  params: Float32Array;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

/**
 * Computes a tight clamped [0..1] bounding box enclosing all glass tubes plus padding.
 * Used to crop only the manifold sub-rectangle from 4K room plates for tiny VRAM footprint.
 */
export function computeWaterFlowBounds(
  tubes: readonly PipeGlassTubeConfig[],
  padX = 0.015,
  padY = 0.015
): NormalizedBounds {
  if (tubes.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }

  let minX = 1;
  let maxX = 0;
  let minY = 1;
  let maxY = 0;

  for (const t of tubes) {
    minX = Math.min(minX, t.xLeftTop, t.xLeftBottom);
    maxX = Math.max(maxX, t.xRightTop, t.xRightBottom);
    minY = Math.min(minY, t.yTop, t.yTop + t.topArch);
    maxY = Math.max(maxY, t.yBottom, t.yBottom + t.bottomArch);
  }

  const clampedMinX = clamp01(minX - padX);
  const clampedMaxX = clamp01(maxX + padX);
  const clampedMinY = clamp01(minY - padY);
  const clampedMaxY = clamp01(maxY + padY);

  return {
    minX: clampedMinX,
    minY: clampedMinY,
    maxX: clampedMaxX,
    maxY: clampedMaxY,
    width: Math.max(0, clampedMaxX - clampedMinX),
    height: Math.max(0, clampedMaxY - clampedMinY),
  };
}

/**
 * Maps normalized crop bounds onto the exact CSS pixel box of the source image
 * rendered with `object-fit: cover; object-position: center`.
 */
export function computeWaterFlowCanvasBox(
  containerW: number,
  containerH: number,
  sourceW: number,
  sourceH: number,
  bounds: NormalizedBounds
): CanvasBox {
  if (
    containerW <= 0 ||
    containerH <= 0 ||
    sourceW <= 0 ||
    sourceH <= 0 ||
    bounds.width <= 0 ||
    bounds.height <= 0
  ) {
    return { left: 0, top: 0, width: 0, height: 0 };
  }

  const cover = computeObjectCoverRect(containerW, containerH, sourceW, sourceH);
  return {
    left: cover.offsetX + bounds.minX * cover.drawWidth,
    top: cover.offsetY + bounds.minY * cover.drawHeight,
    width: bounds.width * cover.drawWidth,
    height: bounds.height * cover.drawHeight,
  };
}

/**
 * Target stabilized mix [0..1] for the manifold water shader.
 */
export function resolveTargetStabilizedMix(stage: number, stabilizeAtStage: number): number {
  return stage >= stabilizeAtStage ? 1 : 0;
}

/**
 * Smoothly steps the alert->stabilized blend factor toward `target` at a linear rate
 * corresponding to `durationSec` for a full 0 -> 1 transition.
 */
export function stepStabilizedMix(
  current: number,
  target: number,
  dtSec: number,
  durationSec = 1.0
): number {
  const clampedCurrent = clamp01(current);
  const clampedTarget = clamp01(target);
  if (dtSec <= 0 || !Number.isFinite(dtSec)) {
    return clampedCurrent;
  }
  const safeDuration = Math.max(0.05, durationSec);
  const maxStep = dtSec / safeDuration;
  const delta = clampedTarget - clampedCurrent;
  if (Math.abs(delta) <= maxStep) {
    return clampedTarget;
  }
  return clamp01(clampedCurrent + Math.sign(delta) * maxStep);
}

/**
 * Packs up to MAX_SHADER_TUBES glass tubes into flat vec4 uniform arrays
 * normalized to crop-local UV coordinates [0..1].
 */
export function packTubesForShader(
  tubes: readonly PipeGlassTubeConfig[],
  bounds: NormalizedBounds
): PackedTubeUniforms {
  const xRects = new Float32Array(MAX_SHADER_TUBES * 4);
  const yGeom = new Float32Array(MAX_SHADER_TUBES * 4);
  const params = new Float32Array(MAX_SHADER_TUBES * 4);

  const safeW = bounds.width > 0 ? bounds.width : 1;
  const safeH = bounds.height > 0 ? bounds.height : 1;
  const count = Math.min(tubes.length, MAX_SHADER_TUBES);

  for (let i = 0; i < count; i++) {
    const t = tubes[i];
    const base = i * 4;

    xRects[base] = (t.xLeftTop - bounds.minX) / safeW;
    xRects[base + 1] = (t.xRightTop - bounds.minX) / safeW;
    xRects[base + 2] = (t.xLeftBottom - bounds.minX) / safeW;
    xRects[base + 3] = (t.xRightBottom - bounds.minX) / safeW;

    yGeom[base] = (t.yTop - bounds.minY) / safeH;
    yGeom[base + 1] = (t.yBottom - bounds.minY) / safeH;
    yGeom[base + 2] = t.topArch / safeH;
    yGeom[base + 3] = t.bottomArch / safeH;

    params[base] = clamp01(t.meniscusY);
    params[base + 1] = t.speed;
    params[base + 2] = t.phase;
    params[base + 3] = t.turbulence;
  }

  return { count, xRects, yGeom, params };
}
