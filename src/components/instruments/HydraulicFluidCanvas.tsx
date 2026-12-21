import React, { useEffect, useRef, useState } from 'react';
import {
  MAX_FLUID_SEGMENTS,
  computeBenchCanvasFrame,
  computeSegmentActiveBounds,
  createInitialSegmentState,
  measureRelativeBox,
  packFluidUniforms,
  stepSegmentRuntimeState,
  type FluidCanvasFrame,
  type HydraulicSegmentSpec,
  type MeasuredSegmentBox,
  type SegmentRuntimeState,
} from '../../utils/hydraulicFluidMath';

export interface HydraulicFluidCanvasProps {
  benchRef: React.RefObject<HTMLDivElement | null>;
  segments: readonly HydraulicSegmentSpec[];
  boreElementsRef: React.RefObject<Record<string, HTMLElement | null>>;
  reducedMotion?: boolean;
  onReadyChange?: (ready: boolean) => void;
}

const VERTEX_SHADER_SRC = `
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SRC = `
precision highp float;

#define MAX_SEGMENTS ${MAX_FLUID_SEGMENTS}

uniform vec2 uResolution;
uniform float uDpr;
uniform float uTime;
uniform int uSegCount;
uniform vec4 uSegRect[MAX_SEGMENTS];    // (left, top, width, height) in canvas-local CSS px
uniform vec4 uSegMotion[MAX_SEGMENTS];  // (dirX, dirY, phasePx, turbulence)
uniform vec4 uSegVisual[MAX_SEGMENTS];  // (fill, speedNorm, phaseSeed, activeStart)
uniform vec4 uSegTone[MAX_SEGMENTS];    // (okMix, overMix, underMix, activeEnd)

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm3(vec2 p) {
  float v = 0.0;
  float amp = 0.54;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += amp * valueNoise(p);
    p = rot * p * 2.04 + vec2(17.1, 31.7);
    amp *= 0.48;
  }
  return v;
}

float ridge(float n) {
  return 1.0 - abs(2.0 * n - 1.0);
}

// Pixel-proportional bubble layer: translucent disc + crescent rim + upper-left specular glint
float bubbleLayerPx(
  vec2 pxCoord,
  float cellPx,
  float density,
  float seedOffset,
  float timeSec
) {
  vec2 grid = pxCoord / cellPx;
  vec2 cell = floor(grid);
  vec2 f = fract(grid) - 0.5;

  float rnd = hash12(cell + seedOffset);
  if (rnd > density) return 0.0;

  float rndX = hash12(cell + seedOffset + 19.3) - 0.5;
  float rndY = hash12(cell + seedOffset + 47.1) - 0.5;
  float wobble = sin(timeSec * 2.6 + rnd * 6.28318 + cell.x * 1.1 + cell.y * 1.3) * 0.11;
  vec2 center = vec2(rndX * 0.42 + wobble, rndY * 0.36);

  float radius = mix(0.11, 0.23, hash12(cell + seedOffset + 79.7));
  vec2 d = f - center;
  float dist = length(d);

  float body = smoothstep(radius, radius * 0.42, dist) * 0.24;
  float rim = smoothstep(radius + 0.055, radius, dist)
            * smoothstep(radius * 0.40, radius * 0.84, dist) * 0.56;
  float spec = smoothstep(
    radius * 0.50,
    radius * 0.08,
    length(d - vec2(-radius * 0.30, -radius * 0.28))
  ) * 0.72;

  return clamp(body + rim + spec, 0.0, 1.0);
}

void main() {
  // Convert WebGL bottom-left fragment coordinates to top-down canvas-local CSS pixels
  vec2 fragCss = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) / max(uDpr, 0.001);

  vec4 outColor = vec4(0.0);

  for (int i = 0; i < MAX_SEGMENTS; i++) {
    if (i >= uSegCount) break;

    vec4 rect = uSegRect[i];
    vec2 local = fragCss - rect.xy;
    if (local.x < -0.5 || local.y < -0.5 || local.x > rect.z + 0.5 || local.y > rect.w + 0.5) {
      continue;
    }

    vec4 mot = uSegMotion[i];
    vec4 vis = uSegVisual[i];
    vec4 ton = uSegTone[i];

    float dirX = mot.x;
    float dirY = mot.y;
    float phasePx = mot.z;
    float turb = clamp(mot.w, 0.0, 1.0);

    float fill = clamp(vis.x, 0.0, 1.0);
    float speedNorm = clamp(vis.y, 0.0, 1.0);
    float seed = vis.z;
    float activeStart = clamp(vis.w, 0.0, 1.0);

    float okMix = clamp(ton.x, 0.0, 1.0);
    float overMix = clamp(ton.y, 0.0, 1.0);
    float underMix = clamp(ton.z, 0.0, 1.0);
    float activeEnd = clamp(ton.w, 0.0, 1.0);

    bool isHoriz = abs(dirX) > 0.5;
    float lengthPx = isHoriz ? max(rect.z, 1.0) : max(rect.w, 1.0);
    float thickPx = isHoriz ? max(rect.w, 1.0) : max(rect.z, 1.0);

    float alongPx;
    float rawAcrossPx;
    float acrossNorm;
    if (isHoriz) {
      alongPx = dirX > 0.0 ? local.x : (rect.z - local.x);
      rawAcrossPx = local.y - rect.w * 0.5;
      acrossNorm = rawAcrossPx / max(rect.w * 0.5, 0.5);
    } else {
      alongPx = dirY > 0.0 ? local.y : (rect.w - local.y);
      rawAcrossPx = local.x - rect.z * 0.5;
      acrossNorm = rawAcrossPx / max(rect.z * 0.5, 0.5);
    }

    float absAcross = abs(acrossNorm);
    if (absAcross > 1.06) continue;

    // Anti-aliased soft inner bore mask
    float maskX = smoothstep(-0.5, 0.5, local.x) * (1.0 - smoothstep(rect.z - 0.5, rect.z + 0.5, local.x));
    float maskY = smoothstep(-0.5, 0.5, local.y) * (1.0 - smoothstep(rect.w - 0.5, rect.w + 0.5, local.y));
    float segMask = clamp(maskX * maskY, 0.0, 1.0);
    if (segMask < 0.004) continue;

    // Cylindrical depth profile (1.0 along center bore, darker curved walls near edges)
    float cyl = sqrt(max(0.16, 1.0 - 0.74 * acrossNorm * acrossNorm));

    // ---------------------------------------------------------
    // 1. Hollow empty glass interior (for drained pipes)
    // ---------------------------------------------------------
    vec3 emptyCol = mix(vec3(0.016, 0.032, 0.052), vec3(0.035, 0.068, 0.102), cyl);
    float emptyRim = exp(-pow((acrossNorm + 0.56) / 0.20, 2.0)) * 0.055;
    emptyCol += vec3(0.55, 0.76, 0.90) * emptyRim;

    // ---------------------------------------------------------
    // 2. Advancing / draining liquid front meniscus
    // ---------------------------------------------------------
    float liquidMask = 1.0;
    float meniscusFoam = 0.0;
    if (fill < 0.999) {
      if (fill <= 0.001) {
        liquidMask = 0.0;
      } else {
        float wobbleFront = sin(acrossNorm * 3.4 + uTime * 9.0 + seed * 3.1) * 1.4
                          + (valueNoise(vec2(acrossNorm * 2.4 + seed, uTime * 5.2)) - 0.5) * 2.6;
        // Parabolic leading edge: core leads wall by ~4.5 px
        float parabolicLead = (1.0 - acrossNorm * acrossNorm) * min(5.5, thickPx * 0.28);
        float frontPx = fill * (lengthPx + 6.0) - 3.0 + parabolicLead * 0.5 + wobbleFront;
        liquidMask = 1.0 - smoothstep(frontPx - 3.5, frontPx + 1.8, alongPx);
        meniscusFoam = exp(-pow((alongPx - frontPx + 2.2) / 3.8, 2.0)) * (0.65 + 0.35 * cyl);
      }
    }

    vec3 segCol = emptyCol;

    if (liquidMask > 0.004 || meniscusFoam > 0.01) {
      // -------------------------------------------------------
      // 3. Base translucent pressurized water palette
      // -------------------------------------------------------
      // Default: cool industrial slate-cyan water echoing the 2.5D room sight glasses
      vec3 defEdge = vec3(0.070, 0.170, 0.245);
      vec3 defMid  = vec3(0.180, 0.385, 0.505);
      vec3 defCore = vec3(0.320, 0.560, 0.680);

      // Stabilized (135 L/s OK): crystal-clear laminar cyan-aqua water (no harsh green dye seam)
      vec3 okEdge = vec3(0.068, 0.195, 0.260);
      vec3 okMid  = vec3(0.165, 0.440, 0.545);
      vec3 okCore = vec3(0.300, 0.640, 0.745);

      // Overpressure (> 135 L/s): natural pressurized blue-cyan water — churned whitewater & speed signal the alert
      vec3 overEdge = vec3(0.060, 0.155, 0.238);
      vec3 overMid  = vec3(0.165, 0.370, 0.500);
      vec3 overCore = vec3(0.320, 0.575, 0.715);

      // Underflow (< 135 L/s): muted cool slate-blue
      vec3 underEdge = vec3(0.058, 0.130, 0.205);
      vec3 underMid  = vec3(0.135, 0.285, 0.405);
      vec3 underCore = vec3(0.235, 0.425, 0.555);

      vec3 colEdge = defEdge;
      vec3 colMid  = defMid;
      vec3 colCore = defCore;

      colEdge = mix(colEdge, underEdge, underMix);
      colMid  = mix(colMid,  underMid,  underMix);
      colCore = mix(colCore, underCore, underMix);

      colEdge = mix(colEdge, okEdge, okMix);
      colMid  = mix(colMid,  okMid,  okMix);
      colCore = mix(colCore, okCore, okMix);

      colEdge = mix(colEdge, overEdge, overMix);
      colMid  = mix(colMid,  overMid,  overMix);
      colCore = mix(colCore, overCore, overMix);

      vec3 waterCol = mix(colEdge, colMid, smoothstep(0.18, 0.72, cyl));
      waterCol = mix(waterCol, colCore, pow(cyl, 2.2) * 0.55);

      // -------------------------------------------------------
      // 4. Dead-end stagnant zone & domain-warped FBM foam
      // -------------------------------------------------------
      float startPx = activeStart * lengthPx;
      float endPx = activeEnd * lengthPx;
      float zoneActive = 1.0;
      if (activeStart > 0.001) {
        zoneActive *= smoothstep(startPx - 8.0, startPx + 8.0, alongPx);
      }
      if (activeEnd < 0.999) {
        zoneActive *= (1.0 - smoothstep(endPx - 8.0, endPx + 8.0, alongPx));
      }
      float localTurb = turb * zoneActive;
      float localSpeedNorm = speedNorm * zoneActive;

      // Parabolic Poiseuille velocity lag: center surges faster than glass walls
      float centerLead = (1.0 - acrossNorm * acrossNorm) * 8.0 * (0.25 + 0.75 * localTurb);
      float flowCoord1 = alongPx - phasePx + centerLead;
      float flowCoord2 = alongPx - phasePx * 0.68 + centerLead * 0.55;

      // Normalize cross coordinate relative to pixel thickness so thin & wide tubes keep organic scale
      float acrossPxScaled = rawAcrossPx * 0.13;
      float eddySway = sin(flowCoord1 * 0.042 + seed * 2.1 - uTime * 1.4) * (0.35 + 0.65 * localTurb);
      vec2 p1 = vec2(flowCoord1 * 0.036 + seed * 3.7, acrossPxScaled + eddySway * 0.42 + seed * 1.9);

      // 3-octave domain warp creates swirling painted-like whitewater filaments
      float warpAmp = mix(0.28, 1.38, localTurb);
      vec2 warp = vec2(
        fbm3(p1 + vec2(4.2, -1.7 + uTime * 0.18 * (0.3 + localSpeedNorm))),
        fbm3(p1 * 1.15 + vec2(-3.1, 6.4 - uTime * 0.15 * (0.3 + localSpeedNorm)))
      ) - 0.5;

      float f1 = fbm3(p1 + warp * warpAmp);
      float f2 = fbm3(vec2(flowCoord2 * 0.052 - seed * 2.3, acrossPxScaled * 1.42 - warp.x * 0.9));

      // Sharp ridged whitewater foam crests (signature look from the room sight glasses)
      float ridgeExp1 = mix(3.4, mix(2.1, 2.5, overMix), localTurb);
      float ridgeExp2 = mix(4.0, mix(2.6, 3.0, overMix), localTurb);
      float ridge1 = pow(ridge(f1), ridgeExp1);
      float ridge2 = pow(ridge(f2), ridgeExp2);
      float foamField = clamp(ridge1 * 0.72 + ridge2 * 0.48, 0.0, 1.0);

      // Foam density scales strongly with flow speed & turbulence; quiet when stagnant or laminar ok, frothy on overpressure
      float activeFlow = smoothstep(0.01, 0.18, localSpeedNorm);
      float foamStrength = activeFlow * mix(0.18, 0.90, localTurb) * mix(1.0, 0.36, okMix) * mix(1.0, 1.16, overMix);
      float foamLow = mix(0.46, mix(0.22, 0.20, overMix), localTurb);
      float foamMask = smoothstep(foamLow, 0.92, foamField) * (0.38 + 0.62 * cyl);

      // Slightly darker & clearer stagnant water so FER / dead-end stubs contrast cleanly against active flow
      waterCol *= mix(0.76, 1.0, activeFlow);

      vec3 foamTint = vec3(0.86, 0.94, 0.98);
      foamTint = mix(foamTint, vec3(0.84, 0.97, 0.99), okMix);
      foamTint = mix(foamTint, vec3(0.92, 0.97, 1.00), overMix);

      waterCol = mix(waterCol, foamTint, clamp(foamMask * foamStrength * 0.78, 0.0, 0.84));

      // Secondary silky caustic sheen (remains visible in calm laminar mode!)
      float causticBase = smoothstep(0.46, 0.88, f1 * 0.55 + f2 * 0.45);
      float causticLaminar = smoothstep(
        0.52,
        0.92,
        valueNoise(vec2(flowCoord2 * 0.026 + seed * 4.1, acrossPxScaled * 2.0 + sin(flowCoord2 * 0.02 + seed) * 0.25))
      );
      float causticMix = mix(causticBase * 0.36, causticLaminar * 0.46, okMix) * cyl;
      vec3 causticTint = mix(vec3(0.55, 0.78, 0.90), vec3(0.52, 0.88, 0.95), okMix);
      causticTint = mix(causticTint, vec3(0.68, 0.88, 0.98), overMix);
      waterCol += causticTint * causticMix * mix(0.32, 0.85, activeFlow);

      // Subtle deeper trough contrast inside turbulent water so white crests really pop
      float troughDark = (1.0 - smoothstep(0.15, 0.65, f1)) * localTurb * activeFlow;
      waterCol *= (1.0 - troughDark * 0.32);

      // -------------------------------------------------------
      // 5. Two staggered pixel-proportional micro-bubble layers
      // -------------------------------------------------------
      vec2 bubbleUv1;
      vec2 bubbleUv2;
      float bubbleDensity1;
      float bubbleDensity2;

      if (localSpeedNorm < 0.025) {
        // Stagnant water behind a closed valve or dead-end cap: sparse micro-bubbles drift upward in world Y
        float rise = uTime * 7.5;
        bubbleUv1 = vec2(fragCss.x + seed * 13.0, fragCss.y + rise + seed * 7.0);
        bubbleUv2 = vec2(fragCss.x * 1.1 + seed * 29.0, fragCss.y + rise * 1.45 + seed * 19.0);
        bubbleDensity1 = 0.20;
        bubbleDensity2 = 0.14;
      } else {
        float bAdv1 = flowCoord1;
        float bAdv2 = flowCoord1 * 1.24 + 37.0;
        bubbleUv1 = isHoriz
          ? vec2(bAdv1 + seed * 23.0, rawAcrossPx + seed * 11.0)
          : vec2(rawAcrossPx + seed * 11.0, bAdv1 + seed * 23.0);
        bubbleUv2 = isHoriz
          ? vec2(bAdv2 + seed * 41.0, rawAcrossPx * 1.05 - seed * 17.0)
          : vec2(rawAcrossPx * 1.05 - seed * 17.0, bAdv2 + seed * 41.0);
        bubbleDensity1 = mix(0.24, 0.56, localTurb) * mix(1.0, 0.58, okMix) * mix(1.0, 1.18, overMix);
        bubbleDensity2 = mix(0.18, 0.44, localTurb) * mix(1.0, 0.52, okMix) * mix(1.0, 1.18, overMix);
      }

      float b1 = bubbleLayerPx(bubbleUv1, 10.5, bubbleDensity1, seed * 3.1 + 1.4, uTime);
      float b2 = bubbleLayerPx(bubbleUv2, 6.4, bubbleDensity2, seed * 5.7 + 9.2, uTime);
      float bubbleEdgeFade = 1.0 - smoothstep(0.68, 0.94, absAcross);
      float bubbles = clamp(b1 * 0.85 + b2 * 0.68, 0.0, 1.0) * bubbleEdgeFade;
      vec3 bubbleTint = mix(vec3(0.86, 0.95, 1.0), vec3(0.86, 0.97, 1.0), okMix);
      bubbleTint = mix(bubbleTint, vec3(0.92, 0.97, 1.0), overMix);
      waterCol += bubbleTint * bubbles * mix(0.28, 0.44, localTurb);

      // Composite filled liquid over hollow dark pipe
      segCol = mix(emptyCol, waterCol, liquidMask);
      // Bright foamy leading meniscus crest during fill/drain
      segCol = mix(segCol, foamTint, clamp(meniscusFoam * 0.82, 0.0, 0.9));
    }

    // ---------------------------------------------------------
    // 6. Cylindrical glass curvature shading & fitting contact AO
    // ---------------------------------------------------------
    // Soft highlight aligned near upper-left glass reflection axis
    float glassSpec = exp(-pow((acrossNorm + 0.54) / 0.16, 2.0));
    float glassCore = exp(-pow((acrossNorm + 0.58) / 0.055, 2.0));
    segCol += vec3(0.76, 0.88, 0.96) * (glassSpec * 0.09 + glassCore * 0.12);

    // Subtle rim bounce light on opposite lower-right bore edge
    float rimBounce = exp(-pow((acrossNorm - 0.72) / 0.15, 2.0));
    vec3 rimTint = mix(vec3(0.45, 0.72, 0.88), vec3(0.48, 0.82, 0.92), okMix);
    rimTint = mix(rimTint, vec3(0.55, 0.80, 0.95), overMix);
    segCol += rimTint * rimBounce * 0.10;

    // Curved inner wall darkening
    float sideShade = smoothstep(0.66, 0.99, absAcross);
    segCol *= (1.0 - sideShade * 0.24);

    // Fitting contact AO at both segment ends so liquid looks recessed into metal collars
    float aoLen = min(11.0, lengthPx * 0.24);
    float endAoStart = 1.0 - smoothstep(0.0, aoLen, alongPx);
    float endAoEnd = 1.0 - smoothstep(0.0, aoLen, lengthPx - alongPx);
    segCol *= (1.0 - max(endAoStart, endAoEnd) * 0.28);

    // Premultiplied blend into output
    outColor = outColor * (1.0 - segMask) + vec4(segCol * segMask, segMask);
  }

  if (outColor.a < 0.002) discard;
  gl_FragColor = outColor;
}
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn('HydraulicFluidCanvas shader compile error:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const vert = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
  if (!vert || !frag) {
    if (vert) gl.deleteShader(vert);
    if (frag) gl.deleteShader(frag);
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    return null;
  }
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  gl.deleteShader(vert);
  gl.deleteShader(frag);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('HydraulicFluidCanvas program link error:', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

/**
 * Single WebGL 1 pressurized-fluid canvas rendered behind all borosilicate glass overlays
 * and metal pipe fittings on the Level 2 hydraulic bench.
 */
export default function HydraulicFluidCanvas({
  benchRef,
  segments,
  boreElementsRef,
  reducedMotion = false,
  onReadyChange,
}: HydraulicFluidCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const segmentsRef = useRef(segments);
  segmentsRef.current = segments;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;
  const onReadyChangeRef = useRef(onReadyChange);
  onReadyChangeRef.current = onReadyChange;

  const boxesRef = useRef<(MeasuredSegmentBox | null)[]>([]);
  const frameRef = useRef<FluidCanvasFrame>({ left: 0, top: 0, width: 0, height: 0 });
  const runtimeStatesRef = useRef<Map<string, SegmentRuntimeState>>(new Map());
  const renderOnceRef = useRef<(() => void) | null>(null);
  const resumeLoopRef = useRef<(() => void) | null>(null);
  const measureRef = useRef<(() => void) | null>(null);

  const [canvasFrame, setCanvasFrame] = useState<FluidCanvasFrame>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
  });
  const [isReady, setIsReady] = useState(false);

  // Measure all visible pipe bore elements relative to benchRef
  useEffect(() => {
    const measureAll = () => {
      const container = benchRef.current;
      const boreMap = boreElementsRef.current;
      if (!container || !boreMap) return;

      const currentSegments = segmentsRef.current;
      const nextBoxes: (MeasuredSegmentBox | null)[] = currentSegments.map((seg) => {
        const el = boreMap[seg.id];
        if (!el) return null;
        return measureRelativeBox(el, container);
      });

      boxesRef.current = nextBoxes;
      const nextFrame = computeBenchCanvasFrame(nextBoxes, 2);
      frameRef.current = nextFrame;

      setCanvasFrame((prev) =>
        Math.abs(prev.left - nextFrame.left) < 0.25 &&
        Math.abs(prev.top - nextFrame.top) < 0.25 &&
        Math.abs(prev.width - nextFrame.width) < 0.25 &&
        Math.abs(prev.height - nextFrame.height) < 0.25
          ? prev
          : nextFrame
      );

      if (reducedMotionRef.current) {
        renderOnceRef.current?.();
      }
    };

    measureRef.current = measureAll;
    measureAll();

    const rafId = requestAnimationFrame(measureAll);
    const t1 = window.setTimeout(measureAll, 180);
    const t2 = window.setTimeout(measureAll, 360);

    const container = benchRef.current;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measureAll) : null;
    if (container && ro) {
      ro.observe(container);
    }
    window.addEventListener('resize', measureAll);

    return () => {
      measureRef.current = null;
      cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro?.disconnect();
      window.removeEventListener('resize', measureAll);
    };
  }, [benchRef, boreElementsRef]);

  // Re-measure when segment topology changes (e.g., layout shift) and trigger static draw if reducedMotion
  useEffect(() => {
    measureRef.current?.();
    if (reducedMotion) {
      renderOnceRef.current?.();
    }
  }, [segments, reducedMotion]);

  // Sync backing buffer resolution to canvasFrame * DPR
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || canvasFrame.width <= 0 || canvasFrame.height <= 0) return;

    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
    const backingW = Math.max(1, Math.round(canvasFrame.width * dpr));
    const backingH = Math.max(1, Math.round(canvasFrame.height * dpr));
    if (canvas.width !== backingW || canvas.height !== backingH) {
      canvas.width = backingW;
      canvas.height = backingH;
    }
    if (reducedMotionRef.current) {
      renderOnceRef.current?.();
    }
  }, [canvasFrame]);

  // WebGL context lifecycle & animation loop (created once; never torn down on valve clicks)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
    });
    if (!gl) {
      setIsReady(false);
      onReadyChangeRef.current?.(false);
      return;
    }

    const program = createProgram(gl);
    if (!program) {
      setIsReady(false);
      onReadyChangeRef.current?.(false);
      return;
    }

    const quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(program, 'aPos');
    const uResolution = gl.getUniformLocation(program, 'uResolution');
    const uDpr = gl.getUniformLocation(program, 'uDpr');
    const uTime = gl.getUniformLocation(program, 'uTime');
    const uSegCount = gl.getUniformLocation(program, 'uSegCount');
    const uSegRect = gl.getUniformLocation(program, 'uSegRect[0]');
    const uSegMotion = gl.getUniformLocation(program, 'uSegMotion[0]');
    const uSegVisual = gl.getUniformLocation(program, 'uSegVisual[0]');
    const uSegTone = gl.getUniformLocation(program, 'uSegTone[0]');

    gl.useProgram(program);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    let disposed = false;
    let contextLost = false;
    let announcedReady = false;
    let rafId: number | null = null;
    let lastNow = performance.now();
    let elapsedSec = 0;

    const renderFrame = (dtSec: number, snapToTarget: boolean) => {
      if (disposed || contextLost) return;
      const frame = frameRef.current;
      if (frame.width <= 0 || frame.height <= 0 || canvas.width <= 0 || canvas.height <= 0) {
        return;
      }

      const dpr = canvas.width / Math.max(1, frame.width);
      const specs = segmentsRef.current;
      const boxes = boxesRef.current;
      const stateMap = runtimeStatesRef.current;

      const boxById = new Map<string, MeasuredSegmentBox>();
      for (let i = 0; i < specs.length && i < boxes.length; i++) {
        const b = boxes[i];
        if (b && b.width >= 1 && b.height >= 1) {
          boxById.set(specs[i].id, b);
        }
      }

      const states: SegmentRuntimeState[] = specs.map((spec, idx) => {
        const targetBounds = computeSegmentActiveBounds(spec, boxes[idx] ?? null, boxById);
        if (snapToTarget) {
          const snapped = createInitialSegmentState(spec, targetBounds);
          stateMap.set(spec.id, snapped);
          return snapped;
        }
        const prev = stateMap.get(spec.id) ?? createInitialSegmentState(spec, targetBounds);
        const next = stepSegmentRuntimeState(prev, spec, dtSec, targetBounds);
        stateMap.set(spec.id, next);
        return next;
      });

      const packed = packFluidUniforms(specs, boxes, states, frame);
      if (packed.count === 0) return;

      elapsedSec = (elapsedSec + dtSec) % 10000;

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(program);
      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform1f(uDpr, dpr);
      gl.uniform1f(uTime, elapsedSec);
      gl.uniform1i(uSegCount, packed.count);
      gl.uniform4fv(uSegRect, packed.rects);
      gl.uniform4fv(uSegMotion, packed.motion);
      gl.uniform4fv(uSegVisual, packed.visual);
      gl.uniform4fv(uSegTone, packed.tone);

      gl.drawArrays(gl.TRIANGLES, 0, 6);

      if (!announcedReady) {
        announcedReady = true;
        setIsReady(true);
        onReadyChangeRef.current?.(true);
      }
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      setIsReady(false);
      onReadyChangeRef.current?.(false);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost, false);

    renderOnceRef.current = () => {
      measureRef.current?.();
      renderFrame(0, reducedMotionRef.current);
    };

    const tick = (now: number) => {
      if (disposed || contextLost || reducedMotionRef.current) {
        rafId = null;
        return;
      }
      rafId = requestAnimationFrame(tick);
      if (typeof document !== 'undefined' && document.hidden) {
        lastNow = now;
        return;
      }
      const dtSec = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
      renderFrame(dtSec, false);
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        lastNow = performance.now();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    resumeLoopRef.current = () => {
      if (!disposed && !contextLost && !reducedMotionRef.current && rafId === null) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    // Initial draw + start loop if motion is allowed
    renderFrame(0, reducedMotionRef.current);
    if (!reducedMotionRef.current) {
      lastNow = performance.now();
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      renderOnceRef.current = null;
      resumeLoopRef.current = null;
      canvas.removeEventListener('webglcontextlost', handleContextLost, false);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (!contextLost) {
        if (quadBuffer) gl.deleteBuffer(quadBuffer);
        gl.deleteProgram(program);
      }
    };
  }, []);

  // Restart/stop RAF if reducedMotion toggles dynamically
  useEffect(() => {
    if (reducedMotion) {
      renderOnceRef.current?.();
    } else {
      resumeLoopRef.current?.();
    }
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="hydraulic-fluid-canvas"
      data-fluid-ready={isReady ? 'true' : 'false'}
      style={{
        left: `${canvasFrame.left}px`,
        top: `${canvasFrame.top}px`,
        width: `${canvasFrame.width}px`,
        height: `${canvasFrame.height}px`,
        opacity: isReady ? 1 : 0,
      }}
      className="pointer-events-none select-none absolute z-[1] transition-opacity duration-200"
    />
  );
}
