export const HYDRA_SCENE_WIDTH = 3840;
export const HYDRA_SCENE_HEIGHT = 2160;

export const SMOKE_PUFF_URLS = [
  '/v2/title/smoke-puff-0.webp',
  '/v2/title/smoke-puff-1.webp',
  '/v2/title/smoke-puff-2.webp',
  '/v2/title/smoke-puff-3.webp',
  '/v2/title/smoke-puff-4.webp',
  '/v2/title/smoke-puff-5.webp',
] as const;

export type SmokePass = 'back' | 'front';

export interface CoverRect {
  offsetX: number;
  offsetY: number;
  drawWidth: number;
  drawHeight: number;
}

export interface SmokeEmitterConfig {
  id: string;
  pass: SmokePass;
  /** Normalized horizontal origin [0..1] in 3840x2160 HYDRA scene space */
  x: number;
  /** Normalized vertical origin [0..1] in 3840x2160 HYDRA scene space */
  y: number;
  /** Number of evenly staggered billowing puffs active simultaneously */
  count: number;
  /** Full lifecycle duration of a puff in seconds */
  periodSec: number;
  /** Total horizontal wind travel (fraction of scene width) */
  driftX: number;
  /** Total vertical buoyant rise (negative = upward, fraction of scene height) */
  driftY: number;
  /** Initial puff diameter as fraction of scene width */
  startSize: number;
  /** Final expanded puff diameter as fraction of scene width */
  endSize: number;
  /** Peak opacity of individual puffs */
  maxAlpha: number;
  /** Share [0..1] of warm crimson-underlit sprites (0..2) vs cool dark night sprites (3..5) */
  warmWeight: number;
  /** Horizontal turbulence amplitude (fraction of scene width) */
  swayAmp: number;
  /** Deterministic seed offset so adjacent chimneys never move in lockstep */
  seed: number;
}

export interface SmokePuffDescriptor {
  key: string;
  emitterId: string;
  spriteUrl: string;
  isWarm: boolean;
  /** Normalized X origin [0..1] in 3840x2160 scene space */
  originX: number;
  /** Normalized Y origin [0..1] in 3840x2160 scene space */
  originY: number;
  /** Base element width as fraction of scene width (matches peak cloud size) */
  boxWidthFrac: number;
  /** Total horizontal travel as fraction of scene width */
  driftXFrac: number;
  /** Total vertical travel as fraction of scene height (negative = upward) */
  driftYFrac: number;
  /** Lateral sway amplitude as fraction of scene width */
  swayFrac: number;
  /** Starting scale multiplier [0..1] relative to boxWidthFrac */
  startScale: number;
  /** Ending scale multiplier relative to boxWidthFrac */
  endScale: number;
  /** Starting rotation in degrees (bounded so crimson underglow stays facing downward) */
  startRotDeg: number;
  /** Total rotation delta in degrees over lifecycle */
  deltaRotDeg: number;
  /** Horizontal mirror (-1 or 1) */
  flipX: 1 | -1;
  /** Peak opacity */
  opacity: number;
  /** Animation duration in seconds */
  durationSec: number;
  /** Negative animation delay in seconds so puffs start pre-populated across the whole column */
  delaySec: number;
}

/**
 * Exact 4 chimney emitters aligned to the 3840x2160 smokeless HYDRA layer.
 * 'front' emitters render directly in front of hd-layer-3-hydra.webp (and behind river + window)
 * so smoke plumes rise naturally in front of the distant city rooftops behind HYDRA.
 */
export const HYDRA_SMOKE_EMITTERS: readonly SmokeEmitterConfig[] = [
  // 1. Leftmost roof cooling stack (closest to sunset -> warmest golden rim, stronger wind drift to merge into neighbors)
  {
    id: 'tower-1-left',
    pass: 'front',
    x: 0.7114,
    y: 0.4778,
    count: 32,
    periodSec: 21.5,
    driftX: 0.168,
    driftY: -0.375,
    startSize: 0.0120,
    endSize: 0.148,
    maxAlpha: 0.96,
    warmWeight: 0.90,
    swayAmp: 0.016,
    seed: 7,
  },
  // 2. Mid-left roof cooling stack
  {
    id: 'tower-2-mid-left',
    pass: 'front',
    x: 0.7417,
    y: 0.4817,
    count: 32,
    periodSec: 22.8,
    driftX: 0.154,
    driftY: -0.370,
    startSize: 0.0124,
    endSize: 0.144,
    maxAlpha: 0.95,
    warmWeight: 0.78,
    swayAmp: 0.016,
    seed: 17,
  },
  // 3. Mid-right roof cooling stack
  {
    id: 'tower-3-mid-right',
    pass: 'front',
    x: 0.7746,
    y: 0.4856,
    count: 32,
    periodSec: 22.0,
    driftX: 0.140,
    driftY: -0.365,
    startSize: 0.0128,
    endSize: 0.140,
    maxAlpha: 0.94,
    warmWeight: 0.64,
    swayAmp: 0.016,
    seed: 29,
  },
  // 4. Rightmost roof cooling stack (farthest from sunset -> cooler dusk mauve shadow)
  {
    id: 'tower-4-right',
    pass: 'front',
    x: 0.8094,
    y: 0.4908,
    count: 32,
    periodSec: 23.4,
    driftX: 0.126,
    driftY: -0.360,
    startSize: 0.0138,
    endSize: 0.136,
    maxAlpha: 0.93,
    warmWeight: 0.50,
    swayAmp: 0.016,
    seed: 41,
  },
];

export function fract(v: number): number {
  return v - Math.floor(v);
}

export function deterministicHash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return fract(s);
}

/**
 * Computes exact CSS `object-cover object-center` geometry so normalized coordinates
 * align sub-pixel-perfectly with the underlying 3840x2160 parallax image on any viewport.
 */
export function computeObjectCoverRect(
  containerWidth: number,
  containerHeight: number,
  mediaWidth = HYDRA_SCENE_WIDTH,
  mediaHeight = HYDRA_SCENE_HEIGHT
): CoverRect {
  if (containerWidth <= 0 || containerHeight <= 0 || mediaWidth <= 0 || mediaHeight <= 0) {
    return { offsetX: 0, offsetY: 0, drawWidth: 0, drawHeight: 0 };
  }

  const containerAspect = containerWidth / containerHeight;
  const mediaAspect = mediaWidth / mediaHeight;

  let drawWidth: number;
  let drawHeight: number;
  if (containerAspect > mediaAspect) {
    drawWidth = containerWidth;
    drawHeight = containerWidth / mediaAspect;
  } else {
    drawHeight = containerHeight;
    drawWidth = containerHeight * mediaAspect;
  }

  return {
    offsetX: (containerWidth - drawWidth) / 2,
    offsetY: (containerHeight - drawHeight) / 2,
    drawWidth,
    drawHeight,
  };
}

export function getEmittersForPass(pass: SmokePass): SmokeEmitterConfig[] {
  return HYDRA_SMOKE_EMITTERS.filter((e) => e.pass === pass);
}

/**
 * Builds deterministic CSS-composited smoke puff descriptors for a render pass.
 * Cool slate shadow clouds are ordered behind warm crimson-underlit clouds so
 * the glowing furnace highlights pop naturally against dark night smoke.
 */
export interface SmokeCanvasCropRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SmokePuffFrame {
  /** Horizontal center position in cover draw-rect pixel coordinates */
  x: number;
  /** Vertical center position in cover draw-rect pixel coordinates */
  y: number;
  /** Scale multiplier relative to puff.boxWidthFrac * drawWidth */
  scale: number;
  /** Drawn pixel size (square sprite width/height) before flipX */
  sizePx: number;
  /** Rotation angle in radians */
  rotationRad: number;
  /** Opacity in [0..1] */
  opacity: number;
  /** Normalized lifecycle progress in [0..1) */
  phase: number;
}

const SMOKE_KEYFRAMES = [
  { t: 0.00, dx: 0.00, yMix: 0.00, sway:  0.00, rot: 0.00, scaleMix: 0.00, alpha: 1.00 },
  { t: 0.12, dx: 0.02, yMix: 0.12, sway:  0.08, rot: 0.10, scaleMix: 0.07, alpha: 0.78 },
  { t: 0.28, dx: 0.16, yMix: 0.30, sway: -0.48, rot: 0.32, scaleMix: 0.28, alpha: 0.50 },
  { t: 0.54, dx: 0.48, yMix: 0.58, sway:  0.92, rot: 0.62, scaleMix: 0.60, alpha: 0.24 },
  { t: 0.78, dx: 0.78, yMix: 0.82, sway: -0.72, rot: 0.86, scaleMix: 0.86, alpha: 0.09 },
  { t: 1.00, dx: 1.00, yMix: 1.00, sway:  0.00, rot: 1.00, scaleMix: 1.00, alpha: 0.00 },
] as const;

const DEG_TO_RAD = Math.PI / 180;

/**
 * Computes a tight pixel bounding box around all active smoke emitters (including
 * peak wind drift, sway, and puff radius), intersected with the container bounds.
 */
export function computeSmokeCanvasCropRect(
  emitters: readonly SmokeEmitterConfig[],
  cover: CoverRect,
  containerWidth: number,
  containerHeight: number
): SmokeCanvasCropRect {
  if (
    emitters.length === 0 ||
    cover.drawWidth <= 0 ||
    cover.drawHeight <= 0 ||
    containerWidth <= 0 ||
    containerHeight <= 0
  ) {
    return { left: 0, top: 0, width: 0, height: 0 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const emitter of emitters) {
    const ox = cover.offsetX + emitter.x * cover.drawWidth;
    const oy = cover.offsetY + emitter.y * cover.drawHeight;
    const maxDriftX = Math.max(0, emitter.driftX * 1.18 * cover.drawWidth);
    const minDriftX = Math.min(0, emitter.driftX * 1.18 * cover.drawWidth);
    const maxSwayX = Math.abs(emitter.swayAmp) * 1.45 * cover.drawWidth;
    const maxRiseY = Math.abs(emitter.driftY) * 1.14 * cover.drawHeight;
    const peakRadius = emitter.endSize * 1.10 * 1.16 * 0.56 * cover.drawWidth;

    minX = Math.min(minX, ox + minDriftX - maxSwayX - peakRadius);
    maxX = Math.max(maxX, ox + maxDriftX + maxSwayX + peakRadius);
    minY = Math.min(minY, oy - maxRiseY - peakRadius);
    maxY = Math.max(maxY, oy + 4);
  }

  const left = Math.max(0, Math.floor(minX));
  const top = Math.max(0, Math.floor(minY));
  const right = Math.min(containerWidth, Math.ceil(maxX));
  const bottom = Math.min(containerHeight, Math.ceil(maxY));

  return {
    left,
    top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

/**
 * Evaluates a single smoke puff's interpolated transform & opacity at `elapsedSec`,
 * matching the 6-stop keyframe curve previously driven by CSS `@keyframes hydra-smoke-plume`.
 */
export function evaluateSmokePuffFrame(
  puff: SmokePuffDescriptor,
  spawnYPx: number,
  drawWidth: number,
  drawHeight: number,
  elapsedSec: number
): SmokePuffFrame {
  const safeDuration = puff.durationSec > 0 ? puff.durationSec : 1;
  const safeElapsed = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const phase = fract((safeElapsed - puff.delaySec) / safeDuration);

  type SmokeKeyframe = (typeof SMOKE_KEYFRAMES)[number];
  let k0: SmokeKeyframe = SMOKE_KEYFRAMES[0];
  let k1: SmokeKeyframe = SMOKE_KEYFRAMES[SMOKE_KEYFRAMES.length - 1];
  for (let i = 0; i < SMOKE_KEYFRAMES.length - 1; i++) {
    if (phase >= SMOKE_KEYFRAMES[i].t && phase <= SMOKE_KEYFRAMES[i + 1].t) {
      k0 = SMOKE_KEYFRAMES[i];
      k1 = SMOKE_KEYFRAMES[i + 1];
      break;
    }
  }

  const span = k1.t - k0.t;
  const u = span > 0 ? (phase - k0.t) / span : 0;

  const dxMix = k0.dx + (k1.dx - k0.dx) * u;
  const yMix = k0.yMix + (k1.yMix - k0.yMix) * u;
  const swayMix = k0.sway + (k1.sway - k0.sway) * u;
  const rotMix = k0.rot + (k1.rot - k0.rot) * u;
  const scaleMix = k0.scaleMix + (k1.scaleMix - k0.scaleMix) * u;
  const alphaMix = k0.alpha + (k1.alpha - k0.alpha) * u;

  const dxPx = puff.driftXFrac * drawWidth;
  const dyPx = puff.driftYFrac * drawHeight;
  const swayPx = puff.swayFrac * drawWidth;
  const scale = puff.startScale + (puff.endScale - puff.startScale) * scaleMix;
  const sizePx = puff.boxWidthFrac * drawWidth * scale;

  return {
    x: puff.originX * drawWidth + dxPx * dxMix + swayPx * swayMix,
    y: puff.originY * drawHeight + spawnYPx + (dyPx - spawnYPx) * yMix,
    scale,
    sizePx,
    rotationRad: (puff.startRotDeg + puff.deltaRotDeg * rotMix) * DEG_TO_RAD,
    opacity: puff.opacity * alphaMix,
    phase,
  };
}

export function buildSmokePuffDescriptors(pass: SmokePass): SmokePuffDescriptor[] {
  const emitters = getEmittersForPass(pass);
  const descriptors: SmokePuffDescriptor[] = [];

  for (const emitter of emitters) {
    const safeCount = Math.max(1, emitter.count);
    const coolList: SmokePuffDescriptor[] = [];
    const warmList: SmokePuffDescriptor[] = [];

    for (let i = 0; i < safeCount; i++) {
      const h1 = deterministicHash(emitter.seed * 31 + i * 17 + 1);
      const h2 = deterministicHash(emitter.seed * 47 + i * 23 + 2);
      const h3 = deterministicHash(emitter.seed * 59 + i * 29 + 3);
      const h4 = deterministicHash(emitter.seed * 71 + i * 37 + 4);

      const isWarm = h2 < emitter.warmWeight;
      const col = Math.floor(h1 * 3) % 3;
      const spriteIdx = isWarm ? col : 3 + col;
      const spriteUrl = SMOKE_PUFF_URLS[spriteIdx];

      const sizeVariation = 0.92 + h4 * 0.18;
      const boxWidthFrac = emitter.endSize * sizeVariation;
      const startScale = Math.max(0.06, Math.min(0.65, emitter.startSize / boxWidthFrac));
      const endScale = 1.02 + h3 * 0.14;

      const mouthSpreadX = (h3 - 0.5) * emitter.startSize * 0.04;
      const originX = emitter.x + mouthSpreadX;
      const originY = emitter.y;

      // Uniform duration per chimney guarantees puffs NEVER drift apart into steam-train gaps over time
      const durationSec = Number(emitter.periodSec.toFixed(2));
      // Keep slotPhase strictly inside [0.001, 0.999) so no puff ever lands on exact -durationSec boundary
      const rawPhase = fract(i / safeCount + (h1 - 0.5) * (0.06 / safeCount));
      const slotPhase = Math.max(0.002, Math.min(0.998, rawPhase));
      const delaySec = Number((-slotPhase * durationSec).toFixed(2));

      // Keep rotation tightly bounded and NEVER flipX so left-side sunset rim light always faces the sun
      const startRotDeg = Number(((h2 - 0.5) * 12).toFixed(1));
      const deltaRotDeg = Number(((h3 - 0.5) * 14).toFixed(1));

      const descriptor: SmokePuffDescriptor = {
        key: `${emitter.id}-${i}`,
        emitterId: emitter.id,
        spriteUrl,
        isWarm,
        originX,
        originY,
        boxWidthFrac,
        driftXFrac: emitter.driftX * (0.82 + h1 * 0.36),
        driftYFrac: emitter.driftY * (0.86 + h2 * 0.28),
        swayFrac: (h3 >= 0.5 ? 1 : -1) * emitter.swayAmp * (0.55 + h4 * 0.9),
        startScale,
        endScale,
        startRotDeg,
        deltaRotDeg,
        flipX: 1,
        opacity: Number((emitter.maxAlpha * (isWarm ? 1 : 0.92)).toFixed(3)),
        durationSec,
        delaySec,
      };

      if (isWarm) {
        warmList.push(descriptor);
      } else {
        coolList.push(descriptor);
      }
    }

    // Paint cool night-slate clouds first (behind) then warm crimson-lit clouds in front
    descriptors.push(...coolList, ...warmList);
  }

  return descriptors;
}
