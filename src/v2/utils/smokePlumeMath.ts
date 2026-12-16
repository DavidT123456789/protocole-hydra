export const HYDRA_SCENE_WIDTH = 2805;
export const HYDRA_SCENE_HEIGHT = 1440;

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
  /** Normalized horizontal origin [0..1] in 2805x1440 HYDRA scene space */
  x: number;
  /** Normalized vertical origin [0..1] in 2805x1440 HYDRA scene space */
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
  /** Normalized X origin [0..1] in 2805x1440 scene space */
  originX: number;
  /** Normalized Y origin [0..1] in 2805x1440 scene space */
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
 * Exact 7 chimney/vent emitters aligned to the 2805x1440 smokeless HYDRA layer.
 * 'back' emitters render behind hd-layer-3-hydra.webp so tower lips naturally mask spawn bases.
 * 'front' emitter renders in front of hd-layer-3-hydra.webp for the courtyard vent crossing tower 3.
 */
export const HYDRA_SMOKE_EMITTERS: readonly SmokeEmitterConfig[] = [
  // 1. Back-left cooling tower (rim width ~0.032 -> startSize 0.023 stays cleanly inside rim)
  {
    id: 'tower-2-back-left',
    pass: 'back',
    x: 0.721,
    y: 0.310,
    count: 7,
    periodSec: 24.5,
    driftX: 0.145,
    driftY: -0.340,
    startSize: 0.023,
    endSize: 0.142,
    maxAlpha: 0.88,
    warmWeight: 0.78,
    swayAmp: 0.007,
    seed: 17,
  },
  // 2. Back-right cooling tower (rim width ~0.038 -> startSize 0.027 stays cleanly inside rim)
  {
    id: 'tower-4-back-right',
    pass: 'back',
    x: 0.841,
    y: 0.288,
    count: 7,
    periodSec: 23.2,
    driftX: 0.155,
    driftY: -0.340,
    startSize: 0.027,
    endSize: 0.150,
    maxAlpha: 0.90,
    warmWeight: 0.80,
    swayAmp: 0.008,
    seed: 41,
  },
  // 3. Front-left main cooling tower (rim width ~0.042 -> startSize 0.030 stays cleanly inside rim)
  {
    id: 'tower-1-front-left',
    pass: 'back',
    x: 0.668,
    y: 0.286,
    count: 8,
    periodSec: 22.0,
    driftX: 0.140,
    driftY: -0.345,
    startSize: 0.030,
    endSize: 0.156,
    maxAlpha: 0.95,
    warmWeight: 0.84,
    swayAmp: 0.008,
    seed: 7,
  },
  // 4. Front-right tallest cooling tower (rim width ~0.045 -> startSize 0.032 stays cleanly inside rim)
  {
    id: 'tower-3-front-right',
    pass: 'back',
    x: 0.788,
    y: 0.260,
    count: 8,
    periodSec: 21.0,
    driftX: 0.155,
    driftY: -0.335,
    startSize: 0.032,
    endSize: 0.164,
    maxAlpha: 0.96,
    warmWeight: 0.85,
    swayAmp: 0.009,
    seed: 29,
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
 * align sub-pixel-perfectly with the underlying 2805x1440 parallax image on any viewport.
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

      const sizeVariation = 0.94 + h4 * 0.12;
      const boxWidthFrac = emitter.endSize * sizeVariation;
      const startScale = Math.max(0.14, Math.min(0.65, emitter.startSize / emitter.endSize));
      const endScale = 1.04 + h3 * 0.08;

      const mouthSpreadX = (h3 - 0.5) * emitter.startSize * 0.14;
      const coolDownwindShift = isWarm ? 0 : 0.004;
      const originX = emitter.x + mouthSpreadX + coolDownwindShift;
      const originY = emitter.y + (isWarm ? 0 : -0.006);

      // Uniform duration per chimney guarantees puffs NEVER drift apart into steam-train gaps over time
      const durationSec = Number(emitter.periodSec.toFixed(2));
      const slotPhase = fract(i / safeCount + (h1 - 0.5) * (0.08 / safeCount));
      const delaySec = Number((-slotPhase * durationSec).toFixed(2));

      // Keep rotation gently bounded (±22 deg) so red underglow stays on the bottom
      const startRotDeg = Number(((h2 - 0.5) * 18).toFixed(1));
      const deltaRotDeg = Number(((h3 - 0.5) * 20).toFixed(1));

      const descriptor: SmokePuffDescriptor = {
        key: `${emitter.id}-${i}`,
        emitterId: emitter.id,
        spriteUrl,
        isWarm,
        originX,
        originY,
        boxWidthFrac,
        driftXFrac: emitter.driftX * (0.94 + h1 * 0.12),
        driftYFrac: emitter.driftY * (0.95 + h2 * 0.10),
        swayFrac: (h3 >= 0.5 ? 1 : -1) * emitter.swayAmp * (0.65 + h4 * 0.7),
        startScale,
        endScale,
        startRotDeg,
        deltaRotDeg,
        flipX: h4 >= 0.5 ? 1 : -1,
        opacity: Number((emitter.maxAlpha * (isWarm ? 1 : 0.86)).toFixed(3)),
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
