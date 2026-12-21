export const MAX_FLUID_SEGMENTS = 16;

export type FluidOrientation = 'horizontal' | 'vertical';
export type FluidTone = 'default' | 'under' | 'ok' | 'over';

export interface HydraulicSegmentSpec {
  id: string;
  orientation: FluidOrientation;
  /** +1 = left->right (horizontal) or top->bottom (vertical); -1 = opposite */
  direction: 1 | -1;
  flowRate: number;
  maxFlowRate: number;
  isFilled: boolean;
  isPressurized: boolean;
  tone: FluidTone;
  phaseSeed: number;
  /** Optional multiplier [0.3..1] to calm municipal intake turbulence when circuit stabilizes */
  calmFactor?: number;
  /** Optional segment ID whose measured center defines activeStart along flow axis */
  flowStartAnchorId?: string;
  /** Optional segment ID whose measured center defines activeEnd along flow axis */
  flowEndAnchorId?: string;
}

export interface MeasuredSegmentBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface FluidCanvasFrame {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SegmentActiveBounds {
  activeStart: number;
  activeEnd: number;
}

export interface SegmentRuntimeState {
  fill: number;
  speed: number;
  turbulence: number;
  phase: number;
  okMix: number;
  overMix: number;
  underMix: number;
  activeStart: number;
  activeEnd: number;
}

export interface PackedFluidUniforms {
  count: number;
  /** [left, top, width, height] in canvas-local CSS px */
  rects: Float32Array;
  /** [dirX, dirY, phase, turbulence] */
  motion: Float32Array;
  /** [fill, speedNorm, phaseSeed, activeStart] */
  visual: Float32Array;
  /** [okMix, overMix, underMix, activeEnd] */
  tone: Float32Array;
}

export interface TargetFluidKinematics {
  targetFill: number;
  targetSpeed: number;
  targetTurbulence: number;
  targetOkMix: number;
  targetOverMix: number;
  targetUnderMix: number;
}

const PHASE_WRAP = 10000;
const FILL_DURATION_SEC = 0.2;
const SPEED_DURATION_SEC = 0.25;
const TURB_DURATION_SEC = 0.5;
const TONE_DURATION_SEC = 0.45;
const ANCHOR_DURATION_SEC = 0.25;
const MAX_REF_SPEED = 240;

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function stepLinear(current: number, target: number, dtSec: number, durationSec: number): number {
  if (dtSec <= 0 || !Number.isFinite(dtSec)) return current;
  const maxStep = dtSec / Math.max(0.05, durationSec);
  const delta = target - current;
  if (Math.abs(delta) <= maxStep) return target;
  return current + Math.sign(delta) * maxStep;
}

function stepExp(current: number, target: number, dtSec: number, durationSec: number): number {
  if (dtSec <= 0 || !Number.isFinite(dtSec)) return current;
  const alpha = 1 - Math.exp(-dtSec / Math.max(0.03, durationSec * 0.35));
  const next = current + (target - current) * alpha;
  return Math.abs(target - next) < 0.001 ? target : next;
}

export function computeTargetFluidKinematics(spec: HydraulicSegmentSpec): TargetFluidKinematics {
  const targetFill = spec.isFilled ? 1 : 0;
  const targetOkMix = spec.tone === 'ok' ? 1 : 0;
  const targetOverMix = spec.tone === 'over' ? 1 : 0;
  const targetUnderMix = spec.tone === 'under' ? 1 : 0;

  if (!spec.isFilled || spec.flowRate <= 0) {
    return {
      targetFill,
      targetSpeed: 0,
      targetTurbulence: 0,
      targetOkMix,
      targetOverMix,
      targetUnderMix,
    };
  }

  const ratio = clamp01(spec.flowRate / Math.max(1, spec.maxFlowRate));
  const pressureMult = spec.isPressurized ? 1.18 : 1.0;
  const calmRaw = spec.calmFactor === undefined ? 1 : clamp01(spec.calmFactor);
  const calmMult = spec.tone === 'default' ? Math.max(0.3, calmRaw) : 1;
  const calmSpeedMult = 0.84 + 0.16 * calmMult;
  const toneSpeedMult = spec.tone === 'ok' ? 0.82 : spec.tone === 'over' ? 1.22 : 1.0;
  const targetSpeed = (52 + ratio * 155) * pressureMult * toneSpeedMult * calmSpeedMult;

  const baseTurb = 0.24 + 0.72 * Math.pow(ratio, 0.85);
  let targetTurbulence = clamp01(baseTurb * calmMult);
  if (spec.tone === 'ok') {
    targetTurbulence = clamp01(Math.max(0.12, Math.min(0.32, baseTurb * 0.34)));
  } else if (spec.tone === 'over') {
    targetTurbulence = clamp01(baseTurb * 1.25 + 0.15);
  }

  return {
    targetFill,
    targetSpeed,
    targetTurbulence,
    targetOkMix,
    targetOverMix,
    targetUnderMix,
  };
}

export function computeSegmentActiveBounds(
  spec: HydraulicSegmentSpec,
  box: MeasuredSegmentBox | null,
  boxById: ReadonlyMap<string, MeasuredSegmentBox>
): SegmentActiveBounds {
  let activeStart = 0;
  let activeEnd = 1;

  if (!box || box.width < 1 || box.height < 1) {
    return { activeStart, activeEnd };
  }

  const isHoriz = spec.orientation === 'horizontal';
  const segOrigin = isHoriz ? box.left : box.top;
  const segLength = Math.max(1, isHoriz ? box.width : box.height);

  const projectAnchorToAlongNorm = (anchorId: string): number | null => {
    const anchorBox = boxById.get(anchorId);
    if (!anchorBox || anchorBox.width < 1 || anchorBox.height < 1) return null;
    const anchorCenter = isHoriz
      ? anchorBox.left + anchorBox.width * 0.5
      : anchorBox.top + anchorBox.height * 0.5;
    const localOffset = anchorCenter - segOrigin;
    const alongPx = spec.direction > 0 ? localOffset : segLength - localOffset;
    return clamp01(alongPx / segLength);
  };

  if (spec.flowStartAnchorId) {
    const startNorm = projectAnchorToAlongNorm(spec.flowStartAnchorId);
    if (startNorm !== null) {
      activeStart = startNorm;
    }
  }

  if (spec.flowEndAnchorId) {
    const endNorm = projectAnchorToAlongNorm(spec.flowEndAnchorId);
    if (endNorm !== null) {
      activeEnd = endNorm;
    }
  }

  if (activeEnd < activeStart) {
    activeEnd = activeStart;
  }

  return { activeStart, activeEnd };
}

export function createInitialSegmentState(
  spec: HydraulicSegmentSpec,
  targetBounds?: SegmentActiveBounds
): SegmentRuntimeState {
  const target = computeTargetFluidKinematics(spec);
  const bounds = targetBounds ?? { activeStart: 0, activeEnd: 1 };
  return {
    fill: target.targetFill,
    speed: target.targetSpeed,
    turbulence: target.targetTurbulence,
    phase: 0,
    okMix: target.targetOkMix,
    overMix: target.targetOverMix,
    underMix: target.targetUnderMix,
    activeStart: clamp01(bounds.activeStart),
    activeEnd: Math.max(clamp01(bounds.activeStart), clamp01(bounds.activeEnd)),
  };
}

export function stepSegmentRuntimeState(
  prev: SegmentRuntimeState,
  spec: HydraulicSegmentSpec,
  dtSec: number,
  targetBounds?: SegmentActiveBounds
): SegmentRuntimeState {
  const target = computeTargetFluidKinematics(spec);
  const bounds = targetBounds ?? { activeStart: 0, activeEnd: 1 };
  const safeDt = Number.isFinite(dtSec) && dtSec > 0 ? dtSec : 0;

  const fill = clamp01(stepLinear(prev.fill, target.targetFill, safeDt, FILL_DURATION_SEC));
  const speed = Math.max(0, stepExp(prev.speed, target.targetSpeed, safeDt, SPEED_DURATION_SEC));
  const turbulence = clamp01(
    stepExp(prev.turbulence, target.targetTurbulence, safeDt, TURB_DURATION_SEC)
  );
  const okMix = clamp01(stepLinear(prev.okMix, target.targetOkMix, safeDt, TONE_DURATION_SEC));
  const overMix = clamp01(stepLinear(prev.overMix, target.targetOverMix, safeDt, TONE_DURATION_SEC));
  const underMix = clamp01(
    stepLinear(prev.underMix, target.targetUnderMix, safeDt, TONE_DURATION_SEC)
  );
  const activeStart = clamp01(
    stepLinear(prev.activeStart, clamp01(bounds.activeStart), safeDt, ANCHOR_DURATION_SEC)
  );
  const activeEnd = Math.max(
    activeStart,
    clamp01(stepLinear(prev.activeEnd, clamp01(bounds.activeEnd), safeDt, ANCHOR_DURATION_SEC))
  );
  const phase = (prev.phase + speed * safeDt) % PHASE_WRAP;

  return {
    fill,
    speed,
    turbulence,
    phase: phase < 0 ? phase + PHASE_WRAP : phase,
    okMix,
    overMix,
    underMix,
    activeStart,
    activeEnd,
  };
}

export function measureRelativeBox(
  el: HTMLElement,
  container: HTMLElement
): MeasuredSegmentBox | null {
  const elRect = el.getBoundingClientRect();
  if (elRect.width < 1 || elRect.height < 1) {
    return null;
  }

  const containerRect = container.getBoundingClientRect();
  const scaleX =
    container.offsetWidth > 0 && containerRect.width > 0
      ? containerRect.width / container.offsetWidth
      : 1;
  const scaleY =
    container.offsetHeight > 0 && containerRect.height > 0
      ? containerRect.height / container.offsetHeight
      : 1;

  const left = (elRect.left - containerRect.left) / (scaleX || 1);
  const top = (elRect.top - containerRect.top) / (scaleY || 1);
  const width = elRect.width / (scaleX || 1);
  const height = elRect.height / (scaleY || 1);

  if (width < 1 || height < 1 || !Number.isFinite(left) || !Number.isFinite(top)) {
    return null;
  }

  return { left, top, width, height };
}

export function computeBenchCanvasFrame(
  boxes: readonly (MeasuredSegmentBox | null)[],
  padPx = 2
): FluidCanvasFrame {
  let hasAny = false;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const box of boxes) {
    if (!box || box.width < 1 || box.height < 1) continue;
    hasAny = true;
    minX = Math.min(minX, box.left);
    minY = Math.min(minY, box.top);
    maxX = Math.max(maxX, box.left + box.width);
    maxY = Math.max(maxY, box.top + box.height);
  }

  if (!hasAny) {
    return { left: 0, top: 0, width: 0, height: 0 };
  }

  const left = minX - padPx;
  const top = minY - padPx;
  return {
    left,
    top,
    width: Math.max(0, maxX + padPx - left),
    height: Math.max(0, maxY + padPx - top),
  };
}

export function packFluidUniforms(
  specs: readonly HydraulicSegmentSpec[],
  boxes: readonly (MeasuredSegmentBox | null)[],
  states: readonly SegmentRuntimeState[],
  frame: FluidCanvasFrame
): PackedFluidUniforms {
  const rects = new Float32Array(MAX_FLUID_SEGMENTS * 4);
  const motion = new Float32Array(MAX_FLUID_SEGMENTS * 4);
  const visual = new Float32Array(MAX_FLUID_SEGMENTS * 4);
  const tone = new Float32Array(MAX_FLUID_SEGMENTS * 4);

  let count = 0;
  const total = Math.min(specs.length, boxes.length, states.length);

  for (let i = 0; i < total && count < MAX_FLUID_SEGMENTS; i++) {
    const box = boxes[i];
    if (!box || box.width < 1 || box.height < 1) continue;

    const spec = specs[i];
    const state = states[i];
    const base = count * 4;

    rects[base] = box.left - frame.left;
    rects[base + 1] = box.top - frame.top;
    rects[base + 2] = box.width;
    rects[base + 3] = box.height;

    const dirX = spec.orientation === 'horizontal' ? spec.direction : 0;
    const dirY = spec.orientation === 'vertical' ? spec.direction : 0;
    motion[base] = dirX;
    motion[base + 1] = dirY;
    motion[base + 2] = state.phase;
    motion[base + 3] = state.turbulence;

    visual[base] = clamp01(state.fill);
    visual[base + 1] = clamp01(state.speed / MAX_REF_SPEED);
    visual[base + 2] = spec.phaseSeed;
    visual[base + 3] = clamp01(state.activeStart);

    tone[base] = clamp01(state.okMix);
    tone[base + 1] = clamp01(state.overMix);
    tone[base + 2] = clamp01(state.underMix);
    tone[base + 3] = clamp01(state.activeEnd);

    count++;
  }

  return { count, rects, motion, visual, tone };
}
