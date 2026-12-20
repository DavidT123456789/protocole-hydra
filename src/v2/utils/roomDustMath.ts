import type { DepthLayerId } from '../types';
import { deterministicHash, fract } from './smokePlumeMath';

export type RoomDustStyle = 'crisp' | 'soft';

export interface RoomDustZoneConfig {
  id: string;
  layer: DepthLayerId;
  /** Optional parallax depth factor when rendered on a dedicated dust-only plane (e.g. 'fore' without a backdrop image) */
  parallaxDepth?: number;
  /** Horizontal bounds in % of the 16:9 depth plane (at yMin when bottom bounds are provided) */
  xMin: number;
  xMax: number;
  /** Optional bottom horizontal bounds at yMax to match diagonal light shafts */
  xMinBottom?: number;
  xMaxBottom?: number;
  /** Vertical bounds in % of the 16:9 depth plane */
  yMin: number;
  yMax: number;
  /** Number of suspended dust motes in this zone */
  count: number;
  /** Base mote diameter range in container-query width units (cqw) */
  minSizeCqw: number;
  maxSizeCqw: number;
  /** Pixel clamp bounds so motes stay legible on small screens and refined on 4K */
  minPx: number;
  maxPx: number;
  /** Peak opacity range [0..1] in alert lighting */
  minOpacity: number;
  maxOpacity: number;
  /** Full drift-loop duration range in seconds */
  minPeriodSec: number;
  maxPeriodSec: number;
  /** Net slow convective drift over one full loop (cqw / cqh) */
  driftXMinCqw: number;
  driftXMaxCqw: number;
  driftYMinCqh: number;
  driftYMaxCqh: number;
  /** Perpendicular organic sway amplitude (cqw / cqh) */
  swayCqw: number;
  swayCqh: number;
  /** Fraction [0..1] of crisp pinhole specks vs softer out-of-focus bokeh motes */
  crispRatio: number;
  /** Palette used while the room is in alert state */
  alertColors: readonly string[];
  /** Palette used once the room is stabilized */
  stabilizedColors: readonly string[];
  /** Optional multiplier applied to opacity when stabilized (default 1) */
  stabilizedOpacityScale?: number;
  /** Deterministic seed for organic, reproducible distribution */
  seed: number;
}

export interface RoomDustMoteDescriptor {
  key: string;
  zoneId: string;
  style: RoomDustStyle;
  xPct: number;
  yPct: number;
  sizeCqw: number;
  heightCqw: number;
  minPx: number;
  maxPx: number;
  minHeightPx: number;
  maxHeightPx: number;
  alertColor: string;
  stabilizedColor: string;
  opacity: number;
  stabilizedOpacity: number;
  twinkle1: number;
  twinkle2: number;
  startRotDeg: number;
  deltaRotDeg: number;
  startScale: number;
  midScale: number;
  peakScale: number;
  durationSec: number;
  delaySec: number;
  dx1Cqw: number;
  dy1Cqh: number;
  dx2Cqw: number;
  dy2Cqh: number;
  dx3Cqw: number;
  dy3Cqh: number;
  dx4Cqw: number;
  dy4Cqh: number;
}

const R2_X = 0.7548776662466927;
const R2_Y = 0.5698402909980532;
const FALLBACK_COLOR = '#e2e8f0';

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function lerp(min: number, max: number, t: number): number {
  return min + (max - min) * t;
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  const r = Math.round(value * factor) / factor;
  return Object.is(r, -0) ? 0 : r;
}

function pickColor(palette: readonly string[], hash: number): string {
  if (!palette || palette.length === 0) return FALLBACK_COLOR;
  const idx = Math.min(palette.length - 1, Math.floor(clamp01(hash) * palette.length));
  return palette[idx] ?? FALLBACK_COLOR;
}

export interface RoomDustMoteFrame {
  xPx: number;
  yPx: number;
  radiusXPx: number;
  radiusYPx: number;
  opacity: number;
  color: string;
  style: RoomDustStyle;
}

function easeInOutCos(t: number): number {
  const c = clamp01(t);
  return 0.5 - 0.5 * Math.cos(Math.PI * c);
}

/**
 * Evaluates a single dust mote's pixel position, radii, opacity, color, and style
 * at `elapsedSec`, matching the 5-keyframe CSS animation (`0, 0.18, 0.50, 0.80, 1.00`)
 * with cosine easing and negative-delay pre-population.
 */
export function evaluateRoomDustMoteFrame(
  mote: RoomDustMoteDescriptor,
  containerWidth: number,
  containerHeight: number,
  elapsedSec: number,
  isStabilized: boolean
): RoomDustMoteFrame {
  const safeW = Number.isFinite(containerWidth) && containerWidth > 0 ? containerWidth : 1;
  const safeH = Number.isFinite(containerHeight) && containerHeight > 0 ? containerHeight : 1;
  const safeDuration = Math.max(0.01, mote.durationSec);
  const safeElapsed = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const p = fract((safeElapsed - mote.delaySec) / safeDuration);

  let dxCqw: number;
  let dyCqh: number;
  let scale: number;
  let alphaMul: number;

  if (p < 0.18) {
    const e = easeInOutCos(p / 0.18);
    dxCqw = lerp(0, mote.dx1Cqw, e);
    dyCqh = lerp(0, mote.dy1Cqh, e);
    scale = lerp(mote.startScale, mote.midScale, e);
    alphaMul = lerp(0, mote.twinkle1, e);
  } else if (p < 0.5) {
    const e = easeInOutCos((p - 0.18) / (0.5 - 0.18));
    dxCqw = lerp(mote.dx1Cqw, mote.dx2Cqw, e);
    dyCqh = lerp(mote.dy1Cqh, mote.dy2Cqh, e);
    scale = lerp(mote.midScale, mote.peakScale, e);
    alphaMul = lerp(mote.twinkle1, 1, e);
  } else if (p < 0.8) {
    const e = easeInOutCos((p - 0.5) / (0.8 - 0.5));
    dxCqw = lerp(mote.dx2Cqw, mote.dx3Cqw, e);
    dyCqh = lerp(mote.dy2Cqh, mote.dy3Cqh, e);
    scale = lerp(mote.peakScale, mote.midScale, e);
    alphaMul = lerp(1, mote.twinkle2, e);
  } else {
    const e = easeInOutCos((p - 0.8) / (1.0 - 0.8));
    dxCqw = lerp(mote.dx3Cqw, mote.dx4Cqw, e);
    dyCqh = lerp(mote.dy3Cqh, mote.dy4Cqh, e);
    scale = lerp(mote.midScale, mote.startScale, e);
    alphaMul = lerp(mote.twinkle2, 0, e);
  }

  const cqwPx = safeW / 100;
  const cqhPx = safeH / 100;
  const xPx = mote.xPct * cqwPx + dxCqw * cqwPx;
  const yPx = mote.yPct * cqhPx + dyCqh * cqhPx;

  const baseW = Math.min(mote.maxPx, Math.max(mote.minPx, mote.sizeCqw * cqwPx));
  const baseH = Math.min(mote.maxHeightPx, Math.max(mote.minHeightPx, mote.heightCqw * cqwPx));
  const radiusXPx = (baseW * scale) * 0.5;
  const radiusYPx = (baseH * scale) * 0.5;

  const baseOpacity = isStabilized ? mote.stabilizedOpacity : mote.opacity;
  const opacity = clamp01(baseOpacity * alphaMul);

  return {
    xPx,
    yPx,
    radiusXPx,
    radiusYPx,
    opacity,
    color: isStabilized ? mote.stabilizedColor : mote.alertColor,
    style: mote.style,
  };
}

/**
 * Generates deterministic, low-discrepancy floating dust mote descriptors
 * for GPU/CSS-composited ambient suspension layers welded to 2.5D depth planes.
 */
export function buildRoomDustMotes(
  zones: readonly RoomDustZoneConfig[]
): RoomDustMoteDescriptor[] {
  const descriptors: RoomDustMoteDescriptor[] = [];

  for (const zone of zones) {
    const safeCount = Math.floor(zone.count);
    if (safeCount <= 0) continue;

    const crispRatio = clamp01(zone.crispRatio);
    const stabilizedScale = zone.stabilizedOpacityScale ?? 1;
    const baseOffsetX = deterministicHash(zone.seed * 17 + 5);
    const baseOffsetY = deterministicHash(zone.seed * 29 + 11);

    for (let i = 0; i < safeCount; i++) {
      const hJitX = deterministicHash(zone.seed * 31 + i * 19 + 3);
      const hJitY = deterministicHash(zone.seed * 37 + i * 23 + 7);
      const hStyle = deterministicHash(zone.seed * 41 + i * 29 + 13);
      const hSize = deterministicHash(zone.seed * 43 + i * 31 + 17);
      const hAspectFlag = deterministicHash(zone.seed * 47 + i * 37 + 19);
      const hAspect = deterministicHash(zone.seed * 53 + i * 41 + 23);
      const hOpacity = deterministicHash(zone.seed * 59 + i * 43 + 29);
      const hPeriod = deterministicHash(zone.seed * 61 + i * 47 + 31);
      const hDelay = deterministicHash(zone.seed * 67 + i * 53 + 37);
      const hDriftX = deterministicHash(zone.seed * 71 + i * 59 + 41);
      const hDriftY = deterministicHash(zone.seed * 73 + i * 61 + 43);
      const hSwayX = deterministicHash(zone.seed * 79 + i * 67 + 47);
      const hSwayY = deterministicHash(zone.seed * 83 + i * 71 + 53);
      const hRot0 = deterministicHash(zone.seed * 89 + i * 73 + 59);
      const hRotD = deterministicHash(zone.seed * 97 + i * 79 + 61);
      const hTw1 = deterministicHash(zone.seed * 101 + i * 83 + 67);
      const hTw2 = deterministicHash(zone.seed * 103 + i * 89 + 71);
      const hSc0 = deterministicHash(zone.seed * 107 + i * 97 + 73);
      const hSc1 = deterministicHash(zone.seed * 109 + i * 101 + 79);
      const hSc2 = deterministicHash(zone.seed * 113 + i * 103 + 83);
      const hAlertCol = deterministicHash(zone.seed * 127 + i * 107 + 89);
      const hStabCol = deterministicHash(zone.seed * 131 + i * 109 + 97);

      // 2D low-discrepancy R2 sequence with light jitter clamped to [0, 1]
      const jitterSpan = safeCount > 1 ? 0.14 / Math.sqrt(safeCount) : 0.08;
      const u = clamp01(fract(baseOffsetX + (i + 1) * R2_X) + (hJitX - 0.5) * jitterSpan);
      const v = clamp01(fract(baseOffsetY + (i + 1) * R2_Y) + (hJitY - 0.5) * jitterSpan);

      const rowXMin = lerp(zone.xMin, zone.xMinBottom ?? zone.xMin, v);
      const rowXMax = lerp(zone.xMax, zone.xMaxBottom ?? zone.xMax, v);
      const xPct = round(lerp(rowXMin, rowXMax, u), 3);
      const yPct = round(lerp(zone.yMin, zone.yMax, v), 3);

      const style: RoomDustStyle = hStyle < crispRatio ? 'crisp' : 'soft';

      const sizeCqw = round(lerp(zone.minSizeCqw, zone.maxSizeCqw, hSize), 4);
      const aspectRatio = hAspectFlag < 0.4 ? lerp(0.8, 1.24, hAspect) : 1;
      const heightCqw = round(sizeCqw * aspectRatio, 4);
      const minHeightPx = round(zone.minPx * aspectRatio, 2);
      const maxHeightPx = round(zone.maxPx * aspectRatio, 2);

      const opacity = round(clamp01(lerp(zone.minOpacity, zone.maxOpacity, hOpacity)), 3);
      const stabilizedOpacity = round(clamp01(opacity * stabilizedScale), 3);

      const durationSec = round(lerp(zone.minPeriodSec, zone.maxPeriodSec, hPeriod), 2);
      const slotPhase = fract((i + 0.15 + hDelay * 0.7) / safeCount);
      const delaySec = slotPhase === 0 ? 0 : round(-slotPhase * durationSec, 2);

      const netDx = lerp(zone.driftXMinCqw, zone.driftXMaxCqw, hDriftX);
      const netDy = lerp(zone.driftYMinCqh, zone.driftYMaxCqh, hDriftY);
      const swayX = (hSwayX * 2 - 1) * zone.swayCqw;
      const swayY = (hSwayY * 2 - 1) * zone.swayCqh;

      const dx1Cqw = round(netDx * 0.22 + swayX * 0.8, 3);
      const dy1Cqh = round(netDy * 0.22 + swayY * 0.65, 3);
      const dx2Cqw = round(netDx * 0.52 - swayX * 0.3, 3);
      const dy2Cqh = round(netDy * 0.52 + swayY * 0.25, 3);
      const dx3Cqw = round(netDx * 0.8 - swayX * 0.85, 3);
      const dy3Cqh = round(netDy * 0.8 - swayY * 0.6, 3);
      const dx4Cqw = round(netDx, 3);
      const dy4Cqh = round(netDy, 3);

      const startRotDeg = round(lerp(0, 180, hRot0), 1);
      const deltaRotDeg = round(lerp(-36, 36, hRotD), 1);

      const twinkle1 = round(lerp(0.56, 0.94, hTw1), 3);
      const twinkle2 = round(lerp(0.48, 0.88, hTw2), 3);

      const startScale = round(lerp(0.78, 0.92, hSc0), 3);
      const midScale = round(lerp(0.96, 1.04, hSc1), 3);
      const peakScale = round(lerp(1.04, 1.16, hSc2), 3);

      const alertColor = pickColor(zone.alertColors, hAlertCol);
      const stabilizedColor = pickColor(zone.stabilizedColors, hStabCol);

      descriptors.push({
        key: `${zone.id}-${i}`,
        zoneId: zone.id,
        style,
        xPct,
        yPct,
        sizeCqw,
        heightCqw,
        minPx: zone.minPx,
        maxPx: zone.maxPx,
        minHeightPx,
        maxHeightPx,
        alertColor,
        stabilizedColor,
        opacity,
        stabilizedOpacity,
        twinkle1,
        twinkle2,
        startRotDeg,
        deltaRotDeg,
        startScale,
        midScale,
        peakScale,
        durationSec,
        delaySec,
        dx1Cqw,
        dy1Cqh,
        dx2Cqw,
        dy2Cqh,
        dx3Cqw,
        dy3Cqh,
        dx4Cqw,
        dy4Cqh,
      });
    }
  }

  return descriptors;
}
