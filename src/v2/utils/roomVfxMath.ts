import type { DepthLayerId, ScreenDeskReflectionConfig } from '../types';
import { deterministicHash, fract } from './smokePlumeMath';

export type RoomVfxKind =
  | 'steam-jet'
  | 'steam-puff'
  | 'water-spray'
  | 'water-splash'
  | 'water-puddle'
  | 'water-ripple'
  | 'water-drip-ripple'
  | 'water-drop';

export interface RoomVfxEmitterConfig {
  id: string;
  kind: RoomVfxKind;
  layer: DepthLayerId;
  spriteUrl: string;
  /** Horizontal anchor position in % of the 16:9 depth plane */
  x: number;
  /** Vertical anchor position in % of the 16:9 depth plane */
  y: number;
  /** Sprite base width in % of the 16:9 depth plane */
  widthPct: number;
  /** Number of staggered looping sprite instances for continuous motion */
  count: number;
  /** Full lifecycle duration of each pulse in seconds */
  periodSec: number;
  /** Base orientation angle in degrees */
  angleDeg: number;
  /** Optional random per-instance angle jitter in degrees */
  angleJitterDeg?: number;
  /** Drift along X axis as percentage of the sprite's own width */
  driftXSelfPct: number;
  /** Drift along Y axis as percentage of the sprite's own height */
  driftYSelfPct: number;
  /** Starting scale multiplier */
  startScale: number;
  /** Ending scale multiplier */
  endScale: number;
  /** Optional horizontal mirror (-1 or 1) */
  flipX?: 1 | -1;
  /** Peak opacity [0..1] */
  maxOpacity: number;
  /** Emitter fades out smoothly once room stage >= fadeOutAtStage */
  fadeOutAtStage?: number;
  /** Emitter fades in smoothly once room stage >= fadeInAtStage */
  fadeInAtStage?: number;
  /** Deterministic seed so adjacent emitters stay organically desynchronized */
  seed: number;
  /** Optional CSS clip-path polygon in 16:9 plane percentages to occlude VFX behind foreground architecture */
  clipPath?: string;
  /** When true, disables random phase/size jitter so paired emitters (e.g., drop + impact ripple) stay locked in sync */
  syncPhase?: boolean;
  /** Optional deterministic phase offset [0..1) applied when syncPhase is true */
  phaseOffset?: number;
}

export interface RoomVfxAnchor {
  /** Transform-origin X in % of sprite box */
  originX: number;
  /** Transform-origin Y in % of sprite box */
  originY: number;
}

export interface RoomVfxSpriteDescriptor {
  key: string;
  emitterId: string;
  kind: RoomVfxKind;
  spriteUrl: string;
  xPct: number;
  yPct: number;
  widthPct: number;
  anchorX: number;
  anchorY: number;
  angleDeg: number;
  deltaRotDeg: number;
  driftXSelfPct: number;
  driftYSelfPct: number;
  startScale: number;
  midScale: number;
  endScale: number;
  flipX: 1 | -1;
  opacity: number;
  durationSec: number;
  delaySec: number;
}

export const ROOM_VFX_ANCHORS: Record<RoomVfxKind, RoomVfxAnchor> = {
  'steam-jet': { originX: 6, originY: 94 },
  'steam-puff': { originX: 14, originY: 86 },
  'water-spray': { originX: 4, originY: 52 },
  'water-splash': { originX: 50, originY: 78 },
  'water-puddle': { originX: 50, originY: 50 },
  'water-ripple': { originX: 50, originY: 50 },
  'water-drip-ripple': { originX: 50, originY: 50 },
  'water-drop': { originX: 50, originY: 15 },
};

/**
 * Computes the target opacity [0..1] for an emitter based on room stabilization stage.
 */
export type HoloAnimationMode = 'none' | 'calm' | 'alert';

/**
 * Resolves the holographic motion mode for a depth plane:
 * - 'none' when reduced motion is enabled or the layer is not holographic
 * - 'calm' once the room is fully stabilized (smooth breathing only, no glitches)
 * - 'alert' while the room is unstable (neon flicker, chromatic micro-glitches, scanline)
 */
export type ScreenHoverTone = 'locked' | 'active' | 'completed';
export type InteractiveScreenState = 'off' | 'alert' | 'active' | 'completed';

/**
 * Maps hotspot lifecycle status to the visual feedback tone of a perspective-mapped screen glass.
 */
export function resolveScreenHoverTone(
  status: 'active-objective' | 'available' | 'locked' | 'completed' | 'collected'
): ScreenHoverTone {
  if (status === 'locked') return 'locked';
  if (status === 'completed' || status === 'collected') return 'completed';
  return 'active';
}

/**
 * Resolves which physical screen illustration should be illuminated on a multi-state hardware prop:
 * - 'completed': tactical/stabilized display stays live permanently once solved
 * - 'alert': warm diagnostic alert wakes up when a locked device is hovered/scanned
 * - 'off': matte standby screen while locked and untouched
 * - 'active': illuminated data interface as soon as the device is unlocked and ready
 */
export function resolveInteractiveScreenState(
  status: 'active-objective' | 'available' | 'locked' | 'completed' | 'collected',
  isEngaged: boolean
): InteractiveScreenState {
  if (status === 'completed' || status === 'collected') return 'completed';
  if (status === 'locked') return isEngaged ? 'alert' : 'off';
  return 'active';
}

export interface CoverAlignedSvgQuad {
  viewBox: string;
  preserveAspectRatio: 'none' | 'xMidYMid slice';
  points: string;
  pathD: string;
  scaleY: number;
}

function fmtCoord(n: number): number {
  return Number(n.toFixed(3));
}

function buildRoundedPolygonPathD(
  vertices: Array<[number, number]>,
  cornerRadius: number
): string {
  const count = vertices.length;
  if (count === 0) return '';
  if (count < 3 || !Number.isFinite(cornerRadius) || cornerRadius <= 0) {
    const segs = vertices.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${fmtCoord(x)} ${fmtCoord(y)}`);
    segs.push('Z');
    return segs.join(' ');
  }

  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const prev = vertices[(i - 1 + count) % count];
    const curr = vertices[i];
    const next = vertices[(i + 1) % count];
    const v1x = prev[0] - curr[0];
    const v1y = prev[1] - curr[1];
    const v2x = next[0] - curr[0];
    const v2y = next[1] - curr[1];
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);

    if (l1 === 0 || l2 === 0) {
      parts.push(`${i === 0 ? 'M' : 'L'} ${fmtCoord(curr[0])} ${fmtCoord(curr[1])}`);
      continue;
    }

    const r = Math.min(cornerRadius, l1 * 0.45, l2 * 0.45);
    const ax = curr[0] + (v1x / l1) * r;
    const ay = curr[1] + (v1y / l1) * r;
    const bx = curr[0] + (v2x / l2) * r;
    const by = curr[1] + (v2y / l2) * r;
    parts.push(
      `${i === 0 ? 'M' : 'L'} ${fmtCoord(ax)} ${fmtCoord(ay)} Q ${fmtCoord(curr[0])} ${fmtCoord(curr[1])} ${fmtCoord(bx)} ${fmtCoord(by)}`
    );
  }
  parts.push('Z');
  return parts.join(' ');
}

/**
 * Projects a 0..100 percentage polygon into an SVG viewBox that matches
 * CSS `object-fit: cover; object-position: center` for a given source sprite
 * aspect ratio (`width / height`), preventing vertical/horizontal drift across
 * desktop and ultrawide viewports.
 */
export function buildCoverAlignedSvgQuad(
  points: string,
  sourceAspectRatio?: number,
  cornerRadius = 0
): CoverAlignedSvgQuad {
  const parsedVertices: Array<[number, number]> = [];
  for (const pair of points.trim().split(/\s+/)) {
    const [rawX, rawY] = pair.split(',');
    const x = Number(rawX);
    const y = Number(rawY);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      parsedVertices.push([x, y]);
    }
  }

  if (
    !sourceAspectRatio ||
    !Number.isFinite(sourceAspectRatio) ||
    sourceAspectRatio <= 0
  ) {
    return {
      viewBox: '0 0 100 100',
      preserveAspectRatio: 'none',
      points,
      pathD: buildRoundedPolygonPathD(parsedVertices, cornerRadius),
      scaleY: 1,
    };
  }

  const scaleY = 1 / sourceAspectRatio;
  const viewBoxHeight = Number((100 * scaleY).toFixed(4));
  const projectedVertices: Array<[number, number]> = parsedVertices.map(([x, y]) => [
    fmtCoord(x),
    fmtCoord(y * scaleY),
  ]);

  return {
    viewBox: `0 0 100 ${viewBoxHeight}`,
    preserveAspectRatio: 'xMidYMid slice',
    points: projectedVertices.map(([x, y]) => `${x},${y}`).join(' '),
    pathD: buildRoundedPolygonPathD(projectedVertices, cornerRadius),
    scaleY,
  };
}

export interface CoverAlignedDeskReflection {
  viewBox: string;
  viewBoxHeight: number;
  preserveAspectRatio: 'none' | 'xMidYMid slice';
  matrixTransform: string;
  clipPolygonPoints: string;
  fadeLine: { x1: number; y1: number; x2: number; y2: number };
  filterBounds: { x: number; y: number; width: number; height: number };
}

function fmtMatrix(n: number): number {
  return Number(n.toFixed(5));
}

/**
 * Computes an SVG-aligned 2D affine reflection mapping a device screen's
 * active sprite onto the tabletop beneath it, matching `object-fit: cover`
 * scaling across viewports. Returns null if the source triangle is degenerate.
 */
export function buildCoverAlignedDeskReflection(
  config: ScreenDeskReflectionConfig,
  fallbackAspectRatio?: number
): CoverAlignedDeskReflection | null {
  const aspect = config.sourceAspectRatio ?? fallbackAspectRatio;
  const hasAspect = typeof aspect === 'number' && Number.isFinite(aspect) && aspect > 0;
  const scaleY = hasAspect ? 1 / aspect : 1;
  const viewBoxHeight = hasAspect ? Number((100 * scaleY).toFixed(4)) : 100;
  const preserveAspectRatio: 'none' | 'xMidYMid slice' = hasAspect
    ? 'xMidYMid slice'
    : 'none';

  const projectPoint = ([x, y]: [number, number]): [number, number] => [x, y * scaleY];
  const [s0, s1, s2] = config.sourceTriangle.map(projectPoint);
  const [d0, d1, d2] = config.targetTriangle.map(projectPoint);

  const usx = s1[0] - s0[0];
  const usy = s1[1] - s0[1];
  const vsx = s2[0] - s0[0];
  const vsy = s2[1] - s0[1];
  const det = usx * vsy - usy * vsx;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-8) {
    return null;
  }

  const inv00 = vsy / det;
  const inv01 = -vsx / det;
  const inv10 = -usy / det;
  const inv11 = usx / det;

  const udx = d1[0] - d0[0];
  const udy = d1[1] - d0[1];
  const vdx = d2[0] - d0[0];
  const vdy = d2[1] - d0[1];

  const a = udx * inv00 + vdx * inv10;
  const c = udx * inv01 + vdx * inv11;
  const b = udy * inv00 + vdy * inv10;
  const d = udy * inv01 + vdy * inv11;
  const e = d0[0] - (a * s0[0] + c * s0[1]);
  const f = d0[1] - (b * s0[0] + d * s0[1]);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const clipPolygonPoints = config.clipPolygonPoints
    .trim()
    .split(/\s+/)
    .map((pair) => {
      const [rawX, rawY] = pair.split(',');
      const x = Number(rawX);
      const y = Number(rawY);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
      const py = y * scaleY;
      minX = Math.min(minX, x);
      minY = Math.min(minY, py);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, py);
      return `${fmtCoord(x)},${fmtCoord(py)}`;
    })
    .filter((entry): entry is string => entry !== null)
    .join(' ');

  const blurPad = 3;
  const filterBounds =
    Number.isFinite(minX) && Number.isFinite(maxX) && Number.isFinite(minY) && Number.isFinite(maxY)
      ? (() => {
          const x = Math.max(0, fmtCoord(minX - blurPad));
          const y = Math.max(0, fmtCoord(minY - blurPad));
          const right = Math.min(100, fmtCoord(maxX + blurPad));
          const bottom = Math.min(viewBoxHeight, fmtCoord(maxY + blurPad));
          return {
            x,
            y,
            width: Math.max(0, fmtCoord(right - x)),
            height: Math.max(0, fmtCoord(bottom - y)),
          };
        })()
      : { x: 0, y: 0, width: 100, height: viewBoxHeight };

  const fadeStart = projectPoint(config.fadeStart);
  const fadeEnd = projectPoint(config.fadeEnd);

  return {
    viewBox: `0 0 100 ${viewBoxHeight}`,
    viewBoxHeight,
    preserveAspectRatio,
    matrixTransform: `matrix(${fmtMatrix(a)} ${fmtMatrix(b)} ${fmtMatrix(c)} ${fmtMatrix(d)} ${fmtMatrix(e)} ${fmtMatrix(f)})`,
    clipPolygonPoints,
    fadeLine: {
      x1: fmtCoord(fadeStart[0]),
      y1: fmtCoord(fadeStart[1]),
      x2: fmtCoord(fadeEnd[0]),
      y2: fmtCoord(fadeEnd[1]),
    },
    filterBounds,
  };
}

export function resolveHoloAnimationMode(
  animatedLayer: 'holo-float' | undefined,
  isFullyStabilized: boolean,
  prefersReducedMotion: boolean
): HoloAnimationMode {
  if (prefersReducedMotion || animatedLayer !== 'holo-float') {
    return 'none';
  }
  return isFullyStabilized ? 'calm' : 'alert';
}

export function computeVfxVisibilityOpacity(
  stage: number,
  fadeOutAtStage?: number,
  fadeInAtStage?: number
): number {
  if (fadeOutAtStage !== undefined && stage >= fadeOutAtStage) {
    return 0;
  }
  if (fadeInAtStage !== undefined && stage < fadeInAtStage) {
    return 0;
  }
  return 1;
}

/**
 * Generates deterministic CSS-composited VFX sprite descriptors for a room depth plane.
 * Uniform period per emitter with evenly staggered negative animation-delay ensures
 * seamless, gap-free looping jets, plumes, sprays, and splashes with zero JS RAF cost.
 */
export function buildRoomVfxSprites(
  emitters: readonly RoomVfxEmitterConfig[]
): RoomVfxSpriteDescriptor[] {
  const descriptors: RoomVfxSpriteDescriptor[] = [];

  for (const emitter of emitters) {
    const safeCount = Math.max(1, Math.floor(emitter.count));
    const anchor = ROOM_VFX_ANCHORS[emitter.kind];
    const baseFlipX: 1 | -1 = emitter.flipX === -1 ? -1 : 1;
    const jitter = emitter.angleJitterDeg ?? 5;

    for (let i = 0; i < safeCount; i++) {
      const flipX: 1 | -1 =
        emitter.kind === 'water-splash' ? (i % 2 === 0 ? baseFlipX : (baseFlipX * -1) as 1 | -1) : baseFlipX;
      const h1 = deterministicHash(emitter.seed * 31 + i * 19 + 3);
      const h2 = deterministicHash(emitter.seed * 43 + i * 23 + 7);
      const h3 = deterministicHash(emitter.seed * 59 + i * 29 + 11);
      const h4 = deterministicHash(emitter.seed * 73 + i * 37 + 13);

      const durationSec = Number(emitter.periodSec.toFixed(2));
      const isSynced = Boolean(emitter.syncPhase);
      const slotPhase = isSynced
        ? fract(i / safeCount + (emitter.phaseOffset ?? 0))
        : fract(i / safeCount + (h1 - 0.5) * (0.14 / safeCount));
      const delaySec =
        slotPhase === 0 ? 0 : Number((-slotPhase * durationSec).toFixed(2));

      const isFlatSurface =
        emitter.kind === 'water-puddle' ||
        emitter.kind === 'water-ripple' ||
        emitter.kind === 'water-drip-ripple';
      const noJitter = isFlatSurface || isSynced;
      const angleDeg = noJitter
        ? Number(emitter.angleDeg.toFixed(1))
        : Number((emitter.angleDeg + (h2 - 0.5) * 2 * jitter).toFixed(1));
      const deltaRotDeg = isFlatSurface || emitter.kind === 'water-drop'
        ? 0
        : emitter.kind === 'water-splash'
        ? Number(((h3 - 0.5) * 6).toFixed(1))
        : emitter.kind === 'steam-puff'
        ? Number(((h3 - 0.5) * 18).toFixed(1))
        : Number(((h3 - 0.5) * 8).toFixed(1));

      const sizeJitter = noJitter ? 1 : 0.93 + h4 * 0.14;
      const startScale = Number(
        (emitter.startScale * (noJitter ? 1 : 0.95 + h1 * 0.1)).toFixed(3)
      );
      const endScale = Number((emitter.endScale * sizeJitter).toFixed(3));
      const midScale = Number(
        (
          startScale +
          (endScale - startScale) *
            (emitter.kind === 'water-splash'
              ? 0.82
              : emitter.kind === 'water-ripple' || emitter.kind === 'water-drip-ripple'
              ? 0.45
              : emitter.kind === 'water-drop'
              ? 0.92
              : 0.58)
        ).toFixed(3)
      );

      const driftScale = noJitter ? 1 : 0.9 + h2 * 0.2;
      const opacity = Number(
        Math.max(
          0,
          Math.min(1, emitter.maxOpacity * (noJitter ? 1 : 0.88 + h3 * 0.14))
        ).toFixed(3)
      );

      descriptors.push({
        key: `${emitter.id}-${i}`,
        emitterId: emitter.id,
        kind: emitter.kind,
        spriteUrl: emitter.spriteUrl,
        xPct: emitter.x,
        yPct: emitter.y,
        widthPct: Number((emitter.widthPct * sizeJitter).toFixed(3)),
        anchorX: anchor.originX,
        anchorY: anchor.originY,
        angleDeg,
        deltaRotDeg,
        driftXSelfPct: Number((emitter.driftXSelfPct * driftScale).toFixed(1)),
        driftYSelfPct: Number((emitter.driftYSelfPct * driftScale).toFixed(1)),
        startScale,
        midScale,
        endScale,
        flipX,
        opacity,
        durationSec,
        delaySec,
      });
    }
  }

  return descriptors;
}
