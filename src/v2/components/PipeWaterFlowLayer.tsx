import { useEffect, useMemo, useRef, useState } from 'react';
import type { RoomDepthPlane } from '../types';
import {
  MAX_SHADER_TUBES,
  computeWaterFlowBounds,
  computeWaterFlowCanvasBox,
  packTubesForShader,
  resolveTargetStabilizedMix,
  stepStabilizedMix,
  type CanvasBox,
  type RoomWaterFlowConfig,
} from '../utils/pipeWaterFlowMath';

export interface PipeWaterFlowLayerProps {
  plane: RoomDepthPlane;
  config: RoomWaterFlowConfig;
  stage: number;
  reducedMotion?: boolean;
  paused?: boolean;
}

const VERTEX_SHADER_SRC = `
attribute vec2 aPos;
varying vec2 vUv;

void main() {
  // Top-down image UVs: clip (-1, 1) -> (0, 0), clip (1, -1) -> (1, 1)
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SRC = `
precision highp float;

#define MAX_TUBES ${MAX_SHADER_TUBES}

varying vec2 vUv;

uniform sampler2D uAlertTex;
uniform sampler2D uStabTex;
uniform float uHasStabTex;
uniform float uTime;
uniform float uStabilized;
uniform int uTubeCount;
uniform vec4 uTubeXRect[MAX_TUBES];   // (xLeftTop, xRightTop, xLeftBottom, xRightBottom)
uniform vec4 uTubeYGeom[MAX_TUBES];   // (yTop, yBottom, topArch, bottomArch)
uniform vec4 uTubeParams[MAX_TUBES];  // (meniscusY, speed, phase, turbulence)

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

// Smooth mirror-fold strictly inside [lo, hi] so samples never pull flanges, ink edges, or air
float mirrorFold(float val, float lo, float hi) {
  float span = max(hi - lo, 0.001);
  float shifted = val - lo;
  float period = span * 2.0;
  float m = mod(shifted, period);
  if (m < 0.0) m += period;
  return m <= span ? (lo + m) : (hi - (m - span));
}

float bubbleLayer(vec2 coord, float time, float cols, float rows, float riseSpeed, float density, float seedOffset) {
  vec2 gridUv = vec2(coord.x * cols, coord.y * rows - time * riseSpeed);
  vec2 cell = floor(gridUv);
  vec2 f = fract(gridUv) - 0.5;

  float rnd = hash12(cell + seedOffset);
  if (rnd > density) return 0.0;

  float rndX = hash12(cell + seedOffset + 17.3) - 0.5;
  float rndY = hash12(cell + seedOffset + 41.7) - 0.5;
  float sway = sin(time * 2.2 + rnd * 6.28318 + cell.y * 1.4) * 0.12;
  vec2 center = vec2(rndX * 0.45 + sway, rndY * 0.35);

  float radius = mix(0.09, 0.21, hash12(cell + seedOffset + 73.1));
  vec2 d = (f - center) * vec2(1.0, 0.88);
  float dist = length(d);

  // Translucent inner disc + soft rim crescent oriented toward upper-left light
  float body = smoothstep(radius, radius * 0.45, dist) * 0.22;
  float rim = smoothstep(radius + 0.05, radius, dist) * smoothstep(radius * 0.42, radius * 0.82, dist) * 0.52;
  float spec = smoothstep(radius * 0.52, radius * 0.10, length(d - vec2(-radius * 0.32, radius * 0.26))) * 0.65;

  return clamp(body + rim + spec, 0.0, 1.0);
}

vec3 sampleContrastRestored(
  sampler2D tex,
  vec2 uv0,
  vec2 uv1,
  float w0,
  float w1,
  vec3 referenceColor
) {
  vec3 c0 = texture2D(tex, uv0).rgb;
  vec3 c1 = texture2D(tex, uv1).rgb;
  vec3 mixed = c0 * w0 + c1 * w1;
  // Restore local contrast lost during dual-phase crossfade so white foam crests stay crisp
  float varianceScale = 1.0 / sqrt(max(0.50, w0 * w0 + w1 * w1));
  float boost = mix(1.0, varianceScale, 0.52);
  return clamp(referenceColor + (mixed - referenceColor) * boost, 0.0, 1.0);
}

void main() {
  vec4 outColor = vec4(0.0);

  for (int i = 0; i < MAX_TUBES; i++) {
    if (i >= uTubeCount) break;

    vec4 xr = uTubeXRect[i];
    vec4 yg = uTubeYGeom[i];
    vec4 pr = uTubeParams[i];

    float yTopBase = yg.x;
    float yBotBase = yg.y;
    float topArch = yg.z;
    float botArch = yg.w;
    float spanY = max(yBotBase - yTopBase, 0.001);

    // Quick vertical rejection
    float padY = abs(topArch) + abs(botArch) + 0.02;
    if (vUv.y < yTopBase - padY || vUv.y > yBotBase + padY) continue;

    // Rough vertical ratio for trapezoid horizontal bounds interpolation
    float vEst = clamp((vUv.y - yTopBase) / spanY, 0.0, 1.0);
    float xL = mix(xr.x, xr.z, vEst);
    float xR = mix(xr.y, xr.w, vEst);
    float halfW = max((xR - xL) * 0.5, 0.0005);
    float cx = (xL + xR) * 0.5;
    float nx = (vUv.x - cx) / halfW;

    if (abs(nx) > 1.03) continue;

    // Curved flange rims across the cylindrical glass
    float archFactor = max(0.0, 1.0 - nx * nx);
    float yTopCurved = yTopBase + topArch * archFactor;
    float yBotCurved = yBotBase + botArch * archFactor;
    float cylSpanY = max(yBotCurved - yTopCurved, 0.001);

    // t: 0 at top rim, 1 at bottom rim; h: 0 at bottom rim, 1 at top rim
    float t = (vUv.y - yTopCurved) / cylSpanY;
    float h = 1.0 - t;
    if (t < -0.01 || t > 1.01) continue;

    // Soft feathered inset mask inside painted ink outlines and metal flanges
    float edgeX = 1.0 - smoothstep(0.89, 0.99, abs(nx));
    float edgeTop = smoothstep(0.0, 0.032, t);
    float edgeBot = smoothstep(0.0, 0.032, h);
    float tubeMask = edgeX * edgeTop * edgeBot;
    if (tubeMask < 0.002) continue;

    float meniscusY = pr.x;
    float speed = pr.y;
    float phase = pr.z;
    float turb = pr.w;
    float cyl = sqrt(max(0.18, 1.0 - 0.78 * nx * nx));
    float centerBoost = 0.65 + 0.55 * archFactor;

    vec3 baseAlert = texture2D(uAlertTex, vUv).rgb;
    vec3 baseStab = uHasStabTex > 0.5 ? texture2D(uStabTex, vUv).rgb : baseAlert;

    // ---------------------------------------------------------
    // 1. ALERT STATE: Full-height turbulent pressurized water up to top flange
    // ---------------------------------------------------------
    float alertTime = uTime * speed;

    // Remap full glass height h in [0..1] strictly into the painted water interior below the static air pocket
    float srcMinH = 0.04;
    float srcMaxH = max(0.30, meniscusY - 0.055);
    float innerPad = 0.055;
    float hTex = mix(srcMinH + innerPad, max(srcMinH + innerPad + 0.15, srcMaxH - innerPad), h);

    // Dual-phase spatial-dithered flow-map advection
    float dither = (valueNoise(vec2(nx * 2.2 + phase, h * 3.8 - phase * 0.65)) - 0.5) * 0.42;
    float cycleAlert = 1.70 / max(speed, 0.35);
    float phA0 = fract((uTime + phase * 0.37) / cycleAlert + dither);
    float phA1 = fract(phA0 + 0.5);
    float wA0 = 1.0 - abs(2.0 * phA0 - 1.0);
    float wA1 = 1.0 - wA0;

    float swirlA = sin(h * 11.2 - alertTime * 3.0 + phase) * 0.68 +
                   cos(h * 6.4 + nx * 3.4 - alertTime * 1.9 + phase * 1.4) * 0.32;
    float rippleA = valueNoise(vec2(nx * 4.5 + swirlA * 0.6, h * 8.0 - alertTime * 1.5 + phase)) - 0.5;

    // Velocity in tube-local (nx, h): upward surge (positive dh) + swirling eddies
    float vyAlert = (0.142 * centerBoost + 0.028 * rippleA) * turb;
    float vxAlert = (swirlA * 0.068 + rippleA * 0.045) * turb * cyl;

    // Strictly clamp vertical sampling inside painted water interior so flow stays upward with zero dark-air bleed
    float safeMaxX = 0.80;

    float hA0 = clamp(hTex - (phA0 - 0.5) * vyAlert, srcMinH, srcMaxH);
    float hA1 = clamp(hTex - (phA1 - 0.5) * vyAlert, srcMinH, srcMaxH);
    float nA0 = mirrorFold(nx - (phA0 - 0.5) * vxAlert, -safeMaxX, safeMaxX);
    float nA1 = mirrorFold(nx - (phA1 - 0.5) * vxAlert, -safeMaxX, safeMaxX);

    vec2 uvA0 = vec2(cx + nA0 * halfW, yBotCurved - hA0 * cylSpanY);
    vec2 uvA1 = vec2(cx + nA1 * halfW, yBotCurved - hA1 * cylSpanY);

    vec3 homeAlert = texture2D(uAlertTex, vec2(vUv.x, yBotCurved - hTex * cylSpanY)).rgb;
    vec3 alertRef = mix(homeAlert, vec3(0.46, 0.50, 0.54), 0.35);
    vec3 flowedAlert = sampleContrastRestored(uAlertTex, uvA0, uvA1, wA0, wA1, alertRef);

    // Subtle caustic shimmer across the entire surging column
    float causticA = valueNoise(vec2(nx * 5.6 + swirlA * 0.8, h * 9.5 - alertTime * 2.8 + phase));
    float causticMaskA = smoothstep(0.56, 0.90, causticA) * (0.35 + 0.65 * centerBoost);
    vec3 alertWater = flowedAlert + vec3(0.11, 0.14, 0.17) * causticMaskA * 0.42;

    // Two staggered layers of organic rising micro-bubbles all the way to the top flange
    float bAlert1 = bubbleLayer(vec2(nx * 0.95, h * 1.0), alertTime, 4.6, 13.5, 2.35, 0.42, phase * 3.1 + 1.0);
    float bAlert2 = bubbleLayer(vec2(nx * 1.05 + 0.31, h * 1.0), alertTime, 7.2, 20.0, 3.15, 0.36, phase * 5.7 + 9.4);
    float bubbleFadeX = 1.0 - smoothstep(0.68, 0.90, abs(nx));
    float bubbleFadeY = smoothstep(0.02, 0.10, h) * smoothstep(0.02, 0.10, t);
    float bubblesAlert = clamp(bAlert1 * 0.85 + bAlert2 * 0.65, 0.0, 1.0) * bubbleFadeX * bubbleFadeY;
    alertWater += vec3(0.84, 0.92, 0.98) * bubblesAlert * 0.28;

    vec3 alertCol = alertWater;

    // ---------------------------------------------------------
    // 2. STABILIZED STATE: Anchored background wall + calm laminar refraction currents & micro-bubbles
    // ---------------------------------------------------------
    vec3 stabCol = baseStab;
    if (uHasStabTex > 0.5 && uStabilized > 0.001) {
      float stabTime = uTime * speed * 0.62;

      // Tiny optical water-refraction shimmer keeping the concrete wall seam aligned 1:1 with the outer wall
      float refNoise = valueNoise(vec2(nx * 3.6, h * 9.0 - stabTime * 2.4 + phase)) - 0.5;
      float refY = (sin(h * 18.0 - stabTime * 3.6 + nx * 2.2 + phase) * 0.0022 + refNoise * 0.0032) * cyl;
      float refX = (cos(h * 13.0 - stabTime * 2.9 + phase) * 0.010 + refNoise * 0.012) * cyl;

      float hBg = clamp(h + refY, 0.01, 0.84);
      float nxBg = mirrorFold(nx + refX, -safeMaxX, safeMaxX);
      vec3 stabBgLower = texture2D(uStabTex, vec2(cx + nxBg * halfW, yBotCurved - hBg * cylSpanY)).rgb;

      // Replace only the static painted meniscus oval near the top flange without shifting the lower wall seam
      float hTopClean = clamp(0.78 - (h - 0.80) * 0.25 + refY, 0.62, 0.82);
      vec3 stabBgUpper = texture2D(uStabTex, vec2(cx + nxBg * halfW, yBotCurved - hTopClean * cylSpanY)).rgb;
      float topMeniscusReplace = smoothstep(0.79, 0.88, h);
      vec3 stabBg = mix(stabBgLower, stabBgUpper, topMeniscusReplace);

      // Gentle laminar upward refraction currents (elongated vertically for calm crystal-clear circulation)
      float causticS1 = valueNoise(vec2(nx * 3.8 + sin(h * 3.2 - stabTime * 1.1 + phase) * 0.22, h * 3.2 - stabTime * 2.2 + phase));
      float causticS2 = valueNoise(vec2(nx * 5.6 - cos(h * 2.8 - stabTime * 0.9 + phase) * 0.18, h * 5.0 - stabTime * 2.9 + phase * 1.7));
      float causticMaskS = smoothstep(0.50, 0.88, causticS1 * 0.62 + causticS2 * 0.38) * cyl * (0.45 + 0.55 * centerBoost);
      vec3 stabWater = stabBg + vec3(0.18, 0.27, 0.25) * causticMaskS * 0.34;

      // Subtle fine vertical shimmer streaks rising smoothly through the clear liquid
      float streakS = smoothstep(
        0.58,
        0.92,
        valueNoise(vec2(nx * 8.2 + sin(h * 4.0 - stabTime * 1.3 + phase) * 0.16, h * 3.8 - stabTime * 3.4 + phase * 2.1))
      ) * cyl * (0.4 + 0.6 * centerBoost);
      stabWater += vec3(0.24, 0.34, 0.33) * streakS * 0.16;

      // Delicate rising micro-bubbles all the way from bottom flange to top flange
      float bStab1 = bubbleLayer(vec2(nx * 0.95, h * 1.0), stabTime, 5.2, 16.0, 1.85, 0.24, phase * 4.3 + 2.0);
      float bStab2 = bubbleLayer(vec2(nx * 1.05 + 0.42, h * 1.0), stabTime, 8.0, 22.0, 2.45, 0.18, phase * 6.1 + 11.2);
      float bubbleFadeYS = smoothstep(0.02, 0.10, h) * smoothstep(0.02, 0.10, t);
      float bubblesStab = clamp(bStab1 * 0.78 + bStab2 * 0.60, 0.0, 1.0) * bubbleFadeX * bubbleFadeYS;
      stabWater += vec3(0.86, 0.97, 0.96) * bubblesStab * 0.36;
      stabCol = stabWater;
    }

    vec3 finalCol = mix(alertCol, stabCol, uStabilized);

    // ---------------------------------------------------------
    // 3. CYLINDRICAL GLASS SPECULARS & FLANGE SHADOWS ON TOP
    // ---------------------------------------------------------
    // Left cool-white glass reflection streak
    float leftSpec = exp(-pow((nx + 0.70) / 0.11, 2.0));
    float leftCore = exp(-pow((nx + 0.72) / 0.036, 2.0));
    finalCol += vec3(0.72, 0.80, 0.86) * (leftSpec * 0.09 + leftCore * 0.14);

    // Right rim bounce reflection (warm crimson neon in alert -> soft emerald-white in stabilized)
    float rightRim = exp(-pow((nx - 0.76) / 0.11, 2.0));
    vec3 rimTint = mix(vec3(0.85, 0.46, 0.44), vec3(0.68, 0.86, 0.78), uStabilized);
    finalCol += rimTint * rightRim * 0.11;

    // Subtle dark glass side curvature shading
    float sideShade = smoothstep(0.70, 0.99, abs(nx));
    finalCol *= (1.0 - sideShade * 0.14);

    // Subtle top & bottom steel flange contact AO so liquid reads recessed behind collars
    float topAo = 1.0 - smoothstep(0.0, 0.085, t);
    float botAo = 1.0 - smoothstep(0.0, 0.055, h);
    finalCol *= (1.0 - topAo * 0.30 - botAo * 0.16);

    // Blend premultiplied into the tube region
    float a = tubeMask;
    outColor = outColor * (1.0 - a) + vec4(finalCol * a, a);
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
    console.warn('PipeWaterFlowLayer shader compile error:', gl.getShaderInfoLog(shader));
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
    console.warn('PipeWaterFlowLayer program link error:', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

function createLinearClampTexture(
  gl: WebGLRenderingContext,
  source: TexImageSource
): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  return tex;
}

function cropImageToCanvas(
  img: HTMLImageElement,
  minX: number,
  minY: number,
  widthFrac: number,
  heightFrac: number
): HTMLCanvasElement {
  const natW = img.naturalWidth || 1;
  const natH = img.naturalHeight || 1;
  const sx = Math.max(0, Math.floor(minX * natW));
  const sy = Math.max(0, Math.floor(minY * natH));
  const sw = Math.max(1, Math.min(natW - sx, Math.ceil(widthFrac * natW)));
  const sh = Math.max(1, Math.min(natH - sy, Math.ceil(heightFrac * natH)));

  const off = document.createElement('canvas');
  off.width = sw;
  off.height = sh;
  const ctx = off.getContext('2d');
  if (ctx) {
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  }
  return off;
}

/**
 * WebGL dual-phase flow-map water animation welded inside painted glass tubes
 * on a 2.5D room depth plane. Crops only the manifold sub-rect from 4K room plates
 * so VRAM stays under ~2 MB while preserving exact pixel registration with object-cover.
 */
export default function PipeWaterFlowLayer({
  plane,
  config,
  stage,
  reducedMotion = false,
  paused = false,
}: PipeWaterFlowLayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef(stage);
  stageRef.current = stage;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const resumeRef = useRef<(() => void) | null>(null);

  const [isReady, setIsReady] = useState(false);
  const [box, setBox] = useState<CanvasBox>({ left: 0, top: 0, width: 0, height: 0 });

  const bounds = useMemo(() => computeWaterFlowBounds(config.tubes), [config.tubes]);
  const packed = useMemo(() => packTubesForShader(config.tubes, bounds), [config.tubes, bounds]);

  useEffect(() => {
    if (reducedMotion || config.tubes.length === 0) return;
    const el = containerRef.current;
    if (!el) return;

    const updateBox = () => {
      const width = el.clientWidth;
      const height = el.clientHeight;
      if (width <= 0 || height <= 0) return;
      const next = computeWaterFlowCanvasBox(
        width,
        height,
        config.sourceWidth,
        config.sourceHeight,
        bounds
      );
      setBox((prev) =>
        Math.abs(prev.left - next.left) < 0.25 &&
        Math.abs(prev.top - next.top) < 0.25 &&
        Math.abs(prev.width - next.width) < 0.25 &&
        Math.abs(prev.height - next.height) < 0.25
          ? prev
          : next
      );
    };

    updateBox();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateBox) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [reducedMotion, config.tubes.length, config.sourceWidth, config.sourceHeight, bounds]);

  useEffect(() => {
    if (reducedMotion || config.tubes.length === 0) return;
    const canvas = canvasRef.current;
    if (!canvas || box.width <= 0 || box.height <= 0) return;

    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
    const backingW = Math.max(1, Math.round(box.width * dpr));
    const backingH = Math.max(1, Math.round(box.height * dpr));
    if (canvas.width !== backingW || canvas.height !== backingH) {
      canvas.width = backingW;
      canvas.height = backingH;
    }
  }, [reducedMotion, config.tubes.length, box.width, box.height]);

  useEffect(() => {
    if (reducedMotion || config.tubes.length === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    setIsReady(false);

    const gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) return;

    const program = createProgram(gl);
    if (!program) return;

    const quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(program, 'aPos');
    const uAlertTex = gl.getUniformLocation(program, 'uAlertTex');
    const uStabTex = gl.getUniformLocation(program, 'uStabTex');
    const uHasStabTex = gl.getUniformLocation(program, 'uHasStabTex');
    const uTime = gl.getUniformLocation(program, 'uTime');
    const uStabilized = gl.getUniformLocation(program, 'uStabilized');
    const uTubeCount = gl.getUniformLocation(program, 'uTubeCount');
    const uTubeXRect = gl.getUniformLocation(program, 'uTubeXRect[0]');
    const uTubeYGeom = gl.getUniformLocation(program, 'uTubeYGeom[0]');
    const uTubeParams = gl.getUniformLocation(program, 'uTubeParams[0]');

    gl.useProgram(program);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(uAlertTex, 0);
    gl.uniform1i(uStabTex, 1);
    gl.uniform1i(uTubeCount, packed.count);
    gl.uniform4fv(uTubeXRect, packed.xRects);
    gl.uniform4fv(uTubeYGeom, packed.yGeom);
    gl.uniform4fv(uTubeParams, packed.params);

    let disposed = false;
    let alertTex: WebGLTexture | null = null;
    let stabTex: WebGLTexture | null = null;
    let hasAlertTex = false;
    let hasStabTex = false;
    let announcedReady = false;
    let rafId: number | null = null;
    let lastNow = performance.now();
    let elapsedSec = 0;
    let stabilizedMix = resolveTargetStabilizedMix(stageRef.current, config.stabilizeAtStage);

    const renderFrame = (dtSec: number) => {
      if (disposed || !hasAlertTex || canvas.width <= 0 || canvas.height <= 0) return;

      const targetMix = resolveTargetStabilizedMix(stageRef.current, config.stabilizeAtStage);
      stabilizedMix = stepStabilizedMix(stabilizedMix, targetMix, dtSec, 1.0);
      elapsedSec += dtSec;

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, alertTex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, stabTex ?? alertTex);
      gl.uniform1f(uHasStabTex, hasStabTex ? 1 : 0);
      gl.uniform1f(uTime, elapsedSec);
      gl.uniform1f(uStabilized, stabilizedMix);

      gl.drawArrays(gl.TRIANGLES, 0, 6);

      if (!announcedReady) {
        announcedReady = true;
        setIsReady(true);
      }
    };

    const tick = (now: number) => {
      if (disposed || pausedRef.current) {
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
      renderFrame(dtSec);
    };

    const startLoopIfReady = () => {
      if (disposed || !hasAlertTex) return;
      renderFrame(0);
      if (!pausedRef.current && rafId === null) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    resumeRef.current = () => {
      if (!disposed && !pausedRef.current && hasAlertTex && rafId === null) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        lastNow = performance.now();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const alertImg = new Image();
    alertImg.decoding = 'async';
    alertImg.crossOrigin = 'anonymous';
    alertImg.onload = () => {
      if (disposed) return;
      const cropped = cropImageToCanvas(
        alertImg,
        bounds.minX,
        bounds.minY,
        bounds.width,
        bounds.height
      );
      alertTex = createLinearClampTexture(gl, cropped);
      hasAlertTex = Boolean(alertTex);
      startLoopIfReady();
    };
    alertImg.src = plane.alertSrc;

    const stabImg = new Image();
    stabImg.decoding = 'async';
    stabImg.crossOrigin = 'anonymous';
    stabImg.onload = () => {
      if (disposed) return;
      const cropped = cropImageToCanvas(
        stabImg,
        bounds.minX,
        bounds.minY,
        bounds.width,
        bounds.height
      );
      stabTex = createLinearClampTexture(gl, cropped);
      hasStabTex = Boolean(stabTex);
      if (hasAlertTex) {
        renderFrame(0);
      }
    };
    stabImg.src = plane.stabilizedSrc;

    return () => {
      disposed = true;
      resumeRef.current = null;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      alertImg.onload = null;
      stabImg.onload = null;
      if (alertTex) gl.deleteTexture(alertTex);
      if (stabTex) gl.deleteTexture(stabTex);
      if (quadBuffer) gl.deleteBuffer(quadBuffer);
      gl.deleteProgram(program);
    };
  }, [reducedMotion, plane.alertSrc, plane.stabilizedSrc, config.stabilizeAtStage, config.tubes.length, bounds, packed]);

  useEffect(() => {
    if (!paused) {
      resumeRef.current?.();
    }
  }, [paused]);

  if (reducedMotion || config.tubes.length === 0) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      data-testid={`pipe-water-flow-layer-${plane.id}`}
      data-water-flow-ready={isReady ? 'true' : 'false'}
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none select-none overflow-hidden z-[12]"
    >
      <canvas
        ref={canvasRef}
        style={{
          left: `${box.left}px`,
          top: `${box.top}px`,
          width: `${box.width}px`,
          height: `${box.height}px`,
          opacity: isReady ? 1 : 0,
        }}
        className="absolute pointer-events-none select-none transition-opacity duration-300 ease-out"
      />
    </div>
  );
}
