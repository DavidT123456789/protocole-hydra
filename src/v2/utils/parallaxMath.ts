import type { ParallaxDollyLayerConfig } from '../types';

/**
 * Clampe une valeur dans l'intervalle [min, max].
 */
export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Calcule le facteur d'échelle minimal (overscan) nécessaire pour qu'un calque
 * décalé en parallaxe (pointeur normalisé dans [-0.5, 0.5], soit +/- 0.5 * maxShiftPx * depth)
 * ne laisse jamais apparaître de bord vide sur un axe de référence minRefAxisPx.
 */
export function computeSafeLayerScale(
  maxShiftPx: number,
  depth: number,
  minRefAxisPx = 720,
  explicitScale?: number
): number {
  const safeAxis = Math.max(1, Math.abs(minRefAxisPx));
  // computeLayerOffset borne le pointeur dans [-0.5, 0.5] : le débattement réel
  // de chaque côté vaut 0.5 * maxShiftPx * depth (course totale = maxShiftPx * depth).
  const maxTravelEachSide = Math.abs(maxShiftPx * depth) * 0.5;
  const computed = clamp(1 + (2 * maxTravelEachSide) / safeAxis + 0.006, 1, 1.25);
  const base = explicitScale !== undefined && Number.isFinite(explicitScale)
    ? clamp(explicitScale, 1, 1.25)
    : 1;
  return Number(Math.max(computed, base).toFixed(4));
}

/**
 * Calcule le facteur d'échelle uniforme minimal couvrant à la fois l'axe X et l'axe Y
 * selon les dimensions réelles de la scène, garantissant zéro bord noir avec un rognage minimal.
 */
export function computeViewportOverscanScale(
  maxShiftX: number,
  maxShiftY: number,
  maxDepth: number,
  stageWidth: number,
  stageHeight: number,
  explicitScale?: number
): number {
  const safeW = Number.isFinite(stageWidth) && stageWidth > 0 ? stageWidth : 1280;
  const safeH = Number.isFinite(stageHeight) && stageHeight > 0 ? stageHeight : 720;
  const scaleX = computeSafeLayerScale(maxShiftX, maxDepth, safeW, explicitScale);
  const scaleY = computeSafeLayerScale(maxShiftY, maxDepth, safeH, explicitScale);
  return Math.max(scaleX, scaleY);
}

/**
 * Calcule le décalage en pixels d'un calque à partir d'une coordonnée pointeur
 * normalisée dans [-0.5, 0.5] et d'un facteur de profondeur.
 */
export function computeLayerOffset(
  normalizedPointer: number,
  maxShiftPx: number,
  depth: number
): number {
  const clampedPointer = clamp(normalizedPointer, -0.5, 0.5);
  const offset = -clampedPointer * maxShiftPx * depth;
  return Object.is(offset, -0) ? 0 : offset;
}

/**
 * Calcule une dérive ambiante douce (courbe organique sin/cos) pour animer
 * subtilement la caméra 2.5D même lorsque le curseur est immobile ou sur mobile.
 */
export function computeAmbientDrift(
  elapsedSec: number,
  amplitudeX = 0.14,
  amplitudeY = 0.09
): { x: number; y: number } {
  const safeTime = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const ax = clamp(Math.abs(amplitudeX), 0, 0.35);
  const ay = clamp(Math.abs(amplitudeY), 0, 0.35);
  const x = Math.sin(safeTime * 0.42) * ax;
  const y = Math.cos(safeTime * 0.31) * ay;
  return {
    x: Object.is(x, -0) ? 0 : x,
    y: Object.is(y, -0) ? 0 : y,
  };
}

/**
 * Fusionne la position normalisée du pointeur et la dérive ambiante en restant
 * strictement dans [-0.5, 0.5] pour garantir l'overscan sans bord visible.
 */
export function combineParallaxInput(
  normalizedPointer: number,
  ambientOffset: number
): number {
  const p = Number.isFinite(normalizedPointer) ? normalizedPointer : 0;
  const a = Number.isFinite(ambientOffset) ? ambientOffset : 0;
  const combined = clamp(p + a, -0.5, 0.5);
  return Object.is(combined, -0) ? 0 : combined;
}

export interface DollyLayerTransform {
  scale: number;
  shiftXPct: number;
  shiftYPct: number;
  opacity: number;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

/**
 * Calcule la transformation multiplan (scale, translation %, opacité smoothstep)
 * d'un calque lors d'un travelling avant (« dolly-in ») selon sa profondeur.
 */
export function computeDollyLayerTransform(
  progress: number,
  depth: number,
  config?: ParallaxDollyLayerConfig,
  baseOpacity = 1
): DollyLayerTransform {
  const p = clamp(progress, 0, 1);
  const safeDepth = Number.isFinite(depth) ? depth : 0;
  const zoomDelta =
    config && Number.isFinite(config.zoomDelta)
      ? Math.max(0, config.zoomDelta)
      : clamp(Math.abs(safeDepth) * 0.7, 0.04, 1.4);

  const rawShiftX = config && Number.isFinite(config.shiftXPct) ? (config.shiftXPct as number) : 0;
  const rawShiftY = config && Number.isFinite(config.shiftYPct) ? (config.shiftYPct as number) : 0;

  const scale = 1 + zoomDelta * p;
  const shiftXPct = normalizeZero(rawShiftX * p);
  const shiftYPct = normalizeZero(rawShiftY * p);

  let opacity = clamp(baseOpacity, 0, 1);
  if (
    config &&
    typeof config.fadeOutStart === 'number' &&
    typeof config.fadeOutEnd === 'number' &&
    Number.isFinite(config.fadeOutStart) &&
    Number.isFinite(config.fadeOutEnd) &&
    config.fadeOutEnd > config.fadeOutStart
  ) {
    const t = clamp((p - config.fadeOutStart) / (config.fadeOutEnd - config.fadeOutStart), 0, 1);
    const smoothstep = t * t * (3 - 2 * t);
    opacity = normalizeZero(opacity * (1 - smoothstep));
  }

  return {
    scale,
    shiftXPct,
    shiftYPct,
    opacity,
  };
}

export interface DollyFadeTiming {
  delayMs: number;
  durationMs: number;
}

/**
 * Convertit les seuils normalisés [fadeOutStart, fadeOutEnd] en délai et durée
 * millisecondes pour une animation de fondu WAAPI exécutée sur le thread compositeur.
 */
export function computeDollyFadeTiming(
  config: ParallaxDollyLayerConfig | undefined,
  totalDurationMs: number
): DollyFadeTiming | null {
  if (
    !config ||
    !Number.isFinite(totalDurationMs) ||
    totalDurationMs <= 0 ||
    typeof config.fadeOutStart !== 'number' ||
    typeof config.fadeOutEnd !== 'number' ||
    !Number.isFinite(config.fadeOutStart) ||
    !Number.isFinite(config.fadeOutEnd) ||
    config.fadeOutEnd <= config.fadeOutStart
  ) {
    return null;
  }

  const start = clamp(config.fadeOutStart, 0, 1);
  const end = clamp(config.fadeOutEnd, 0, 1);
  if (end <= start) return null;

  return {
    delayMs: Math.round(start * totalDurationMs),
    durationMs: Math.max(1, Math.round((end - start) * totalDurationMs)),
  };
}

/**
 * Formate une transformation multiplan en valeur CSS GPU `translate3d(...) scale(...)`.
 */
export function formatDollyTransformCss(
  transform: Pick<DollyLayerTransform, 'scale' | 'shiftXPct' | 'shiftYPct'>
): string {
  return `translate3d(${transform.shiftXPct}%, ${transform.shiftYPct}%, 0) scale(${transform.scale})`;
}

export const TOUCH_PARALLAX_DRAG_THRESHOLD_PX = 8;
export const TOUCH_PARALLAX_RETURN_DELAY_MS = 420;

/**
 * Détermine si un déplacement tactile dépasse le seuil minimal distinguant
 * un glissement de parallaxe d'un simple tap.
 */
export function hasExceededDragThreshold(
  deltaX: number,
  deltaY: number,
  thresholdPx = TOUCH_PARALLAX_DRAG_THRESHOLD_PX
): boolean {
  if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY)) return false;
  const safeThreshold =
    Number.isFinite(thresholdPx) && thresholdPx > 0
      ? thresholdPx
      : TOUCH_PARALLAX_DRAG_THRESHOLD_PX;
  return Math.hypot(deltaX, deltaY) >= safeThreshold;
}

/**
 * Convertit un glissement tactile relatif (deltaX, deltaY en pixels) en coordonnées
 * pointeur normalisées dans [-0.5, 0.5] avec un signe de manipulation directe :
 * glisser le doigt à droite fait suivre le premier plan vers la droite.
 */
export function computeTouchDragParallax(
  deltaX: number,
  deltaY: number,
  referenceWidth: number,
  referenceHeight: number,
  startX = 0,
  startY = 0,
  travelFraction = 0.35
): { x: number; y: number } {
  const dx = Number.isFinite(deltaX) ? deltaX : 0;
  const dy = Number.isFinite(deltaY) ? deltaY : 0;
  const safeStartX = Number.isFinite(startX) ? clamp(startX, -0.5, 0.5) : 0;
  const safeStartY = Number.isFinite(startY) ? clamp(startY, -0.5, 0.5) : 0;
  const safeW = Number.isFinite(referenceWidth) && referenceWidth > 0 ? referenceWidth : 1280;
  const safeH = Number.isFinite(referenceHeight) && referenceHeight > 0 ? referenceHeight : 720;
  const safeFraction = clamp(
    Number.isFinite(travelFraction) ? Math.abs(travelFraction) : 0.35,
    0.15,
    1
  );

  const spanX = clamp(safeW * safeFraction, 110, 300);
  const spanY = clamp(safeH * safeFraction, 70, 200);

  return {
    x: normalizeZero(clamp(safeStartX - (dx / spanX) * 0.5, -0.5, 0.5)),
    y: normalizeZero(clamp(safeStartY - (dy / spanY) * 0.5, -0.5, 0.5)),
  };
}

/**
 * Calcule l'échelle de départ (< 1) d'un léger mouvement d'avancée à l'entrée d'une salle,
 * bornée par l'overscan disponible afin de ne jamais révéler de bord noir.
 */
export function computeRoomEntryDollyStartScale(
  depth: number,
  overscanScale = 1.07
): number {
  const safeDepth = Number.isFinite(depth) ? Math.abs(depth) : 0;
  const safeOverscan = Number.isFinite(overscanScale) && overscanScale > 1 ? overscanScale : 1;
  const pullback = clamp(0.008 + safeDepth * 0.036, 0.012, 0.068);
  const minSafeScale = safeOverscan > 1 ? clamp(1.003 / safeOverscan, 0.9, 1) : 1;
  return Number(clamp(Math.max(1 - pullback, minSafeScale), 0.9, 1).toFixed(4));
}

