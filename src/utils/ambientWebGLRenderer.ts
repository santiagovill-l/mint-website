import type { WebGLMotionStyle } from '@/composables/useAmbientArt';

export type AmbientGpuTier = 'hardware' | 'software';

export interface AmbientInitResult {
  ok: boolean;
  gpuTier: AmbientGpuTier;
  floatFbo: boolean;
}

const SCENE_RES = 256;
const BLUR_RES = 128;
/** The canvas is stretched over the whole window: at 512 a still frame looks coarse. */
const OUTPUT_RES = 1024;
const SOFTWARE_OUTPUT_RES = 512;
const ANIMATION_FRAMERATE = 60;
const ROTATION_DIRECTION = 0.001;
const TRANSITION_MS = 650;
const RAPID_SKIP_THRESHOLD_MS = 1500;
const RAPID_TRANSITION_MS = 250;
const MOTION_TRANSITION_MS = 650;
const SOFTWARE_GPU_RE = /swiftshader|llvmpipe|lavapipe|softpipe|software|basic render driver|mesa offscreen/i;

const VERTEX_SHADER_SRC = `#version 300 es
layout(location = 0) in vec2 a_position;
out vec2 v_uv;

void main() {
  v_uv = vec2(a_position.x * 0.5 + 0.5, (1.0 - a_position.y) * 0.5);
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FULLSCREEN_VERTEX_SHADER_SRC = `#version 300 es
layout(location = 0) in vec2 a_position;
out vec2 v_uv;

void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const SCENE_FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_currentArtwork;
uniform sampler2D u_previousArtwork;
uniform float u_transitionProgress;
uniform float u_hasPrevious;
uniform float u_hasArtwork;
uniform vec3 u_baseCol0;
uniform vec3 u_baseCol1;
uniform vec4 u_layerGeo[7];
uniform float u_imgScale;

const float LAYER_ALPHAS[7] = float[7](0.55, 0.28, 0.18, 0.80, 0.65, 0.50, 0.36);

// Cider-style pre-grade directly on sampled artwork so hues stay crisp instead of averaging to grey
vec3 preGrade(vec3 c) {
  c = (c - 0.5) * 1.28 + 0.5;
  float g = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(g), c, 1.65);
  return clamp(c, 0.0, 1.25);
}

vec4 sampleArtworkCrossfaded(vec2 uv) {
  vec4 curr = textureLod(u_currentArtwork, uv, 0.8);
  curr.rgb = preGrade(curr.rgb);
  if (u_hasPrevious > 0.5 && u_transitionProgress < 1.0) {
    vec4 prev = textureLod(u_previousArtwork, uv, 0.8);
    prev.rgb = preGrade(prev.rgb);
    return mix(prev, curr, u_transitionProgress);
  }
  return curr;
}

void main() {
  float gradT = (v_uv.x + v_uv.y) * 0.5;
  vec3 baseGrad = mix(u_baseCol0, u_baseCol1, gradT);

  vec3 accumColor = baseGrad;
  if (u_hasArtwork > 0.5) {
    vec2 baseUv = (v_uv - 0.5) / max(0.5, u_imgScale * 1.45) + 0.5;
    vec4 baseArt = sampleArtworkCrossfaded(baseUv);
    accumColor = mix(baseGrad, baseArt.rgb, baseArt.a);

    for (int i = 0; i < 7; i++) {
      vec2 d = (v_uv - u_layerGeo[i].xy) - 0.5;
      vec2 rs = u_layerGeo[i].zw;
      vec2 uv = vec2(d.x * rs.x - d.y * rs.y, d.x * rs.y + d.y * rs.x) + 0.5;
      vec4 layerSample = sampleArtworkCrossfaded(uv);
      accumColor = mix(accumColor, layerSample.rgb, layerSample.a * LAYER_ALPHAS[i]);
    }
  }

  fragColor = vec4(max(vec3(0.0), accumColor), 1.0);
}
`;

const OSCILLATION_FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_source;
uniform float u_time;
uniform float u_oscPhase;
uniform float u_speed;
uniform float u_freq;
uniform float u_scale;
uniform float u_motionStyle;
uniform float u_prevMotionStyle;
uniform float u_motionBlend;

vec2 computeDisplacedUV(vec2 uv, float style) {
  if (style > 0.5 && style < 1.5) {
    // Aurora Drift: continuous diagonal curtain waves
    float waveA = sin(uv.y * 5.2 + u_time * 0.75 + cos(uv.x * 3.0 - u_time * 0.45));
    float waveB = cos(uv.x * 4.4 - u_time * 0.62 + sin(uv.y * 2.6 + u_time * 0.55));
    return clamp(uv + vec2(waveA * 0.085, waveB * 0.075), 0.0, 1.0);
  }
  if (style >= 1.5 && style < 2.5) {
    // Orbital Vortex: gentle radial swirl with counter-drifting bands
    vec2 centered = uv - 0.5;
    float dist = length(centered);
    float swirl = sin(u_time * 0.48 + dist * 4.2) * 0.42 * (1.0 - smoothstep(0.0, 0.85, dist));
    float c = cos(swirl);
    float s = sin(swirl);
    vec2 spun = vec2(centered.x * c - centered.y * s, centered.x * s + centered.y * c) + 0.5;
    return clamp(
      spun + vec2(sin(uv.y * 3.2 + u_time * 0.4) * 0.03, cos(uv.x * 3.2 - u_time * 0.35) * 0.03),
      0.0,
      1.0
    );
  }
  if (style >= 2.5 && style < 3.5) {
    // Rhythmic Tide: concentric breathing ripples
    vec2 centered = uv - 0.5;
    float dist = max(0.0001, length(centered));
    vec2 dir = centered / dist;
    float ripple = sin(dist * 10.5 - u_time * 1.45) * 0.045 + cos(dist * 6.0 + u_time * 0.7) * 0.025;
    return clamp(uv + dir * ripple, 0.0, 1.0);
  }
  if (style >= 3.5) {
    // Silk Prism: broad anisotropic folds
    float foldX = sin(uv.x * 3.6 + sin(uv.y * 2.8 + u_time * 0.68) * 1.35 + u_time * 0.36);
    float foldY = cos(uv.y * 3.2 + cos(uv.x * 2.5 - u_time * 0.52) * 1.25 - u_time * 0.31);
    return clamp(uv + vec2(foldX * 0.095, foldY * 0.085), 0.0, 1.0);
  }

  // Default: Cider's continuous 4-column horizontal sine-wave ribbon warp over the composited scene
  float y_px = uv.y * 512.0;
  float speed1 = 0.05 * u_speed;
  float speed2 = 0.03 * u_speed;
  float speed3 = 0.06 * u_speed;

  float phase1 = u_oscPhase * 0.75;
  float phase2 = u_oscPhase * 0.45;
  float phase3 = u_oscPhase * 0.90;

  float val1 = sin(phase1 + (y_px * u_freq) * speed1 * 10.0);
  float val2 = sin(phase2 + (y_px * u_freq) * speed2 * 10.0);
  float val3 = sin(phase3 + (y_px * u_freq) * speed3 * 10.0);

  float x1 = clamp(0.25 + val1 * u_scale, 0.05, 0.45);
  float x2 = clamp(0.50 + val2 * u_scale, x1 + 0.05, 0.70);
  float x3 = clamp(0.75 + val3 * u_scale, x2 + 0.05, 0.95);

  float x = uv.x;
  float u = 0.0;
  if (x < x1) {
    u = (x / max(0.0001, x1)) * 0.25;
  } else if (x < x2) {
    u = 0.25 + ((x - x1) / max(0.0001, x2 - x1)) * 0.25;
  } else if (x < x3) {
    u = 0.50 + ((x - x2) / max(0.0001, x3 - x2)) * 0.25;
  } else {
    u = 0.75 + ((x - x3) / max(0.0001, 1.0 - x3)) * 0.25;
  }
  return vec2(clamp(u, 0.0, 1.0), uv.y);
}

vec2 getDisplacedUV(vec2 uv) {
  vec2 currUV = computeDisplacedUV(uv, u_motionStyle);
  if (u_motionBlend >= 0.999 || abs(u_motionStyle - u_prevMotionStyle) < 0.1) {
    return currUV;
  }
  vec2 prevUV = computeDisplacedUV(uv, u_prevMotionStyle);
  return mix(prevUV, currUV, u_motionBlend);
}

void main() {
  vec2 displacedUV = getDisplacedUV(v_uv);
  fragColor = texture(u_source, displacedUV);
}
`;

const DOWNSAMPLE_FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_source;
uniform vec2 u_offset;

void main() {
  vec3 sum = texture(u_source, v_uv + vec2(-u_offset.x, -u_offset.y)).rgb;
  sum += texture(u_source, v_uv + vec2( u_offset.x, -u_offset.y)).rgb;
  sum += texture(u_source, v_uv + vec2(-u_offset.x,  u_offset.y)).rgb;
  sum += texture(u_source, v_uv + vec2( u_offset.x,  u_offset.y)).rgb;
  fragColor = vec4(sum * 0.25, 1.0);
}
`;

const BLUR_FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_source;
uniform vec2 u_direction;

void main() {
  // Exact 1-texel 9-tap hardware-bilinear Gaussian blur (17-tap discrete equivalent, sigma = 3.6)
  vec3 sum = texture(u_source, v_uv).rgb * 0.112832;
  sum += (texture(u_source, v_uv + u_direction * 1.471095).rgb + texture(u_source, v_uv - u_direction * 1.471095).rgb) * 0.205258;
  sum += (texture(u_source, v_uv + u_direction * 3.432892).rgb + texture(u_source, v_uv - u_direction * 3.432892).rgb) * 0.140594;
  sum += (texture(u_source, v_uv + u_direction * 5.395477).rgb + texture(u_source, v_uv - u_direction * 5.395477).rgb) * 0.071142;
  sum += (texture(u_source, v_uv + u_direction * 7.359233).rgb + texture(u_source, v_uv - u_direction * 7.359233).rgb) * 0.026590;
  fragColor = vec4(max(vec3(0.0), sum), 1.0);
}
`;

const FINAL_FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_source;
uniform vec2 u_sourceSize;
uniform float u_breathingScale;
uniform float u_gradientRotation;
uniform float u_time;

vec2 scaleUV(vec2 uv, float scale, vec2 center) {
  return (uv - center) / scale + center;
}

vec2 rotateUV(vec2 uv, float angle, vec2 center) {
  float s = sin(angle);
  float c = cos(angle);
  vec2 d = uv - center;
  return vec2(d.x * c - d.y * s, d.x * s + d.y * c) + center;
}

// 4-tap C2-continuous Cubic B-Spline upscale prevents bilinear grid creases
vec3 sampleBicubic(sampler2D tex, vec2 uv, vec2 texSize) {
  vec2 invTexSize = 1.0 / texSize;
  vec2 coord = uv * texSize - 0.5;
  vec2 f = fract(coord);
  vec2 base = coord - f;

  vec2 f2 = f * f;
  vec2 f3 = f2 * f;

  vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w2 = (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0;
  vec2 w3 = f3 / 6.0;

  vec2 s0 = w0 + w1;
  vec2 s1 = w2 + w3;

  vec2 t0 = (base - 0.5 + w1 / s0) * invTexSize;
  vec2 t1 = (base + 1.5 + w3 / s1) * invTexSize;

  vec3 c00 = texture(tex, vec2(t0.x, t0.y)).rgb;
  vec3 c10 = texture(tex, vec2(t1.x, t0.y)).rgb;
  vec3 c01 = texture(tex, vec2(t0.x, t1.y)).rgb;
  vec3 c11 = texture(tex, vec2(t1.x, t1.y)).rgb;

  return mix(mix(c00, c10, s1.x), mix(c01, c11, s1.x), s1.y);
}

void main() {
  vec2 center = vec2(0.5);
  float zoom = 1.65 * u_breathingScale;
  float rot = u_gradientRotation * 0.06;

  vec2 mainUV = rotateUV(scaleUV(v_uv, zoom, center), rot, center);
  vec3 sum = sampleBicubic(u_source, mainUV, u_sourceSize);

  // Cider-inspired post-blur counter-rotating bloom
  vec2 bloomUV1 = rotateUV(scaleUV(v_uv, zoom * 1.08, center), rot * 1.9, center);
  vec2 bloomUV2 = rotateUV(scaleUV(v_uv, zoom * 1.16, center), -rot * 1.5, center);

  vec3 s1 = sampleBicubic(u_source, bloomUV1, u_sourceSize);
  vec3 s2 = sampleBicubic(u_source, bloomUV2, u_sourceSize);

  vec3 bloom1 = max(vec3(0.0), s1 - 0.32);
  vec3 rawBloom2 = max(vec3(0.0), s2 - 0.32);
  float b2Luma = dot(rawBloom2, vec3(0.2126, 0.7152, 0.0722));
  vec3 bloom2 = mix(vec3(b2Luma), rawBloom2, 1.5);

  sum += bloom1 * 0.22 + bloom2 * 0.14;

  // Clean Mint final polish without double-darkening
  float luma = dot(sum, vec3(0.2126, 0.7152, 0.0722));
  sum = mix(vec3(luma), sum, 1.22);
  sum = (sum - 0.5) * 1.12 + 0.5;
  sum *= 1.08;
  sum = mix(vec3(0.0431, 0.0431, 0.0510), clamp(sum, 0.0, 1.0), 0.86);

  // Animated triangular Interleaved Gradient Noise (IGN) dither
  vec2 ditherCoord = gl_FragCoord.xy + vec2(fract(u_time * 13.37) * 53.0, fract(u_time * 7.91) * 37.0);
  float ign1 = fract(52.9829189 * fract(dot(ditherCoord, vec2(0.06711056, 0.00583715))));
  float ign2 = fract(52.9829189 * fract(dot(ditherCoord + vec2(17.0, 31.0), vec2(0.06711056, 0.00583715))));
  sum += (ign1 + ign2 - 1.0) / 255.0;

  fragColor = vec4(clamp(sum, 0.0, 1.0), 1.0);
}
`;

interface FboTarget {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function easeInOutCubic(value: number): number {
  return value < 0.5 ? 4 * value * value * value : 1 - (-2 * value + 2) ** 3 / 2;
}

function motionStyleIndex(style: WebGLMotionStyle): number {
  switch (style) {
    case 'aurora':
      return 1;
    case 'orbit':
      return 2;
    case 'pulse':
      return 3;
    case 'prism':
      return 4;
    default:
      return 0;
  }
}

function hslToRgbInto(out: [number, number, number], hNorm: number, s: number, l: number): void {
  const chromaFactor = 1 - Math.abs(2 * l - 1);
  const offsets = [0, 4, 2];
  for (let c = 0; c < 3; c++) {
    const modVal = (((hNorm * 6 + offsets[c]!) % 6) + 6) % 6;
    const rgb = clamp(Math.abs(modVal - 3) - 1, 0, 1);
    out[c] = l + s * (rgb - 0.5) * chromaFactor;
  }
}

function orbitBoostFor(style: number): number {
  return style >= 1.5 && style < 2.5 ? 1.85 : 1.0;
}

function pulseBoostFor(style: number, t: number): number {
  return style >= 2.5 && style < 3.5 ? 1.0 + Math.sin(t * 1.3) * 0.14 : 1.0;
}

function driftUvXFor(style: number, t: number): number {
  if (style > 0.5 && style < 1.5) return Math.sin(t * 0.55) * 0.09;
  if (style >= 3.5) return Math.cos(t * 0.48) * 0.11;
  return 0.0;
}

function driftUvYFor(style: number, t: number): number {
  if (style > 0.5 && style < 1.5) return Math.cos(t * 0.42) * 0.065;
  if (style >= 3.5) return Math.sin(t * 0.38) * 0.08;
  return 0.0;
}

export type AmbientArtworkSource = ImageBitmap | HTMLImageElement;

export class AmbientWebGLRenderer {
  private readonly canvas: HTMLCanvasElement | OffscreenCanvas;
  private gl: WebGL2RenderingContext | null = null;

  private sceneProgram: WebGLProgram | null = null;
  private oscillationProgram: WebGLProgram | null = null;
  private downsampleProgram: WebGLProgram | null = null;
  private blurProgram: WebGLProgram | null = null;
  private finalProgram: WebGLProgram | null = null;

  private vao: WebGLVertexArrayObject | null = null;
  private vbo: WebGLBuffer | null = null;

  private fboScene: FboTarget | null = null;
  private fboOsc: FboTarget | null = null;
  private fboBlurA: FboTarget | null = null;
  private fboBlurB: FboTarget | null = null;

  private currentTexture: WebGLTexture | null = null;
  private previousTexture: WebGLTexture | null = null;
  private hasPrevious = false;
  private hasArtwork = false;
  private floatFboSupported = false;
  private gpuTier: AmbientGpuTier = 'hardware';
  private outputRes = OUTPUT_RES;

  // Scene program uniforms
  private uCurrArtLoc: WebGLUniformLocation | null = null;
  private uPrevArtLoc: WebGLUniformLocation | null = null;
  private uTransProgLoc: WebGLUniformLocation | null = null;
  private uHasPrevLoc: WebGLUniformLocation | null = null;
  private uHasArtLoc: WebGLUniformLocation | null = null;
  private uBaseCol0Loc: WebGLUniformLocation | null = null;
  private uBaseCol1Loc: WebGLUniformLocation | null = null;
  private uLayerGeoLoc: WebGLUniformLocation | null = null;
  private uImgScaleLoc: WebGLUniformLocation | null = null;

  // Oscillation program uniforms
  private uOscSourceLoc: WebGLUniformLocation | null = null;
  private uOscTimeLoc: WebGLUniformLocation | null = null;
  private uOscPhaseLoc: WebGLUniformLocation | null = null;
  private uOscSpeedLoc: WebGLUniformLocation | null = null;
  private uOscFreqLoc: WebGLUniformLocation | null = null;
  private uOscScaleLoc: WebGLUniformLocation | null = null;
  private uOscMotionStyleLoc: WebGLUniformLocation | null = null;
  private uOscPrevMotionStyleLoc: WebGLUniformLocation | null = null;
  private uOscMotionBlendLoc: WebGLUniformLocation | null = null;

  // Downsample uniforms
  private uDownsampleSourceLoc: WebGLUniformLocation | null = null;
  private uDownsampleOffsetLoc: WebGLUniformLocation | null = null;

  // Blur uniforms
  private uBlurSourceLoc: WebGLUniformLocation | null = null;
  private uBlurDirLoc: WebGLUniformLocation | null = null;

  // Final pass uniforms
  private uFinalSourceLoc: WebGLUniformLocation | null = null;
  private uFinalSourceSizeLoc: WebGLUniformLocation | null = null;
  private uFinalBreathingLoc: WebGLUniformLocation | null = null;
  private uFinalGradRotLoc: WebGLUniformLocation | null = null;
  private uFinalTimeLoc: WebGLUniformLocation | null = null;

  private readonly layerGeoData = new Float32Array(28);
  private readonly baseCol0: [number, number, number] = [0, 0, 0];
  private readonly baseCol1: [number, number, number] = [0, 0, 0];

  private keyHsl: [number, number, number] = [355, 76, 48];
  private bpm = 77;
  private imgScale = 2;

  private activeMotionIndex = 0;
  private prevMotionIndex = 0;
  private motionBlend = 1;
  private motionTransitionStarted = 0;

  private rotation = 1;
  private rotationDirection = 1;
  private pulseCounter = 0;
  private time = 0;
  private oscPhase = 0;
  private gradientRotation = 0;
  private breathingScale = 1;
  private breathingPhase = 0;

  private transitionProgress = 1;
  private transitionStarted = 0;
  private effectiveTransitionDuration = TRANSITION_MS;
  private lastImageChangeTime = 0;

  private targetFps = 60;
  private paused = false;
  private reducedMotion = false;
  private disposed = false;

  private frameRequest = 0;
  private lastFrameStamp = 0;
  private lastRenderStamp = 0;
  private frameBudget = 0;

  constructor(canvas: HTMLCanvasElement | OffscreenCanvas) {
    this.canvas = canvas;
  }

  init(): AmbientInitResult {
    this.canvas.width = OUTPUT_RES;
    this.canvas.height = OUTPUT_RES;

    const context = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'default',
      preserveDrawingBuffer: false,
    }) as WebGL2RenderingContext | null;

    if (!context) {
      return { ok: false, gpuTier: 'hardware', floatFbo: false };
    }
    this.gl = context;

    this.gpuTier = this.detectGpuTier(context);
    if (this.gpuTier === 'software') {
      this.outputRes = SOFTWARE_OUTPUT_RES;
      this.canvas.width = this.outputRes;
      this.canvas.height = this.outputRes;
    }
    const hasFloatExt = Boolean(
      context.getExtension('EXT_color_buffer_float') ||
        context.getExtension('EXT_color_buffer_half_float'),
    );

    this.sceneProgram = this.linkProgram(VERTEX_SHADER_SRC, SCENE_FRAGMENT_SHADER_SRC);
    this.oscillationProgram = this.linkProgram(
      FULLSCREEN_VERTEX_SHADER_SRC,
      OSCILLATION_FRAGMENT_SHADER_SRC,
    );
    this.downsampleProgram = this.linkProgram(
      FULLSCREEN_VERTEX_SHADER_SRC,
      DOWNSAMPLE_FRAGMENT_SHADER_SRC,
    );
    this.blurProgram = this.linkProgram(FULLSCREEN_VERTEX_SHADER_SRC, BLUR_FRAGMENT_SHADER_SRC);
    this.finalProgram = this.linkProgram(FULLSCREEN_VERTEX_SHADER_SRC, FINAL_FRAGMENT_SHADER_SRC);

    if (
      !this.sceneProgram ||
      !this.oscillationProgram ||
      !this.downsampleProgram ||
      !this.blurProgram ||
      !this.finalProgram
    ) {
      this.dispose(false);
      return { ok: false, gpuTier: this.gpuTier, floatFbo: false };
    }

    this.vbo = context.createBuffer();
    if (!this.vbo) {
      this.dispose(false);
      return { ok: false, gpuTier: this.gpuTier, floatFbo: false };
    }
    context.bindBuffer(context.ARRAY_BUFFER, this.vbo);
    context.bufferData(
      context.ARRAY_BUFFER,
      new Float32Array([-1.0, -1.0, 1.0, -1.0, -1.0, 1.0, 1.0, 1.0]),
      context.STATIC_DRAW,
    );

    this.vao = context.createVertexArray();
    if (!this.vao) {
      this.dispose(false);
      return { ok: false, gpuTier: this.gpuTier, floatFbo: false };
    }
    context.bindVertexArray(this.vao);
    context.bindBuffer(context.ARRAY_BUFFER, this.vbo);
    context.enableVertexAttribArray(0);
    context.vertexAttribPointer(0, 2, context.FLOAT, false, 0, 0);
    context.bindVertexArray(null);

    const sceneFbo = this.createFbo(SCENE_RES, SCENE_RES, context.MIRRORED_REPEAT, hasFloatExt);
    const oscFbo = this.createFbo(SCENE_RES, SCENE_RES, context.CLAMP_TO_EDGE, hasFloatExt);
    const blurAFbo = this.createFbo(BLUR_RES, BLUR_RES, context.MIRRORED_REPEAT, hasFloatExt);
    const blurBFbo = this.createFbo(BLUR_RES, BLUR_RES, context.CLAMP_TO_EDGE, hasFloatExt);

    if (!sceneFbo || !oscFbo || !blurAFbo || !blurBFbo) {
      this.dispose(false);
      return { ok: false, gpuTier: this.gpuTier, floatFbo: false };
    }
    this.fboScene = sceneFbo.target;
    this.fboOsc = oscFbo.target;
    this.fboBlurA = blurAFbo.target;
    this.fboBlurB = blurBFbo.target;
    this.floatFboSupported =
      sceneFbo.isFloat && oscFbo.isFloat && blurAFbo.isFloat && blurBFbo.isFloat;

    this.currentTexture = this.createArtworkTexture(context);
    this.previousTexture = this.createArtworkTexture(context);
    if (!this.currentTexture || !this.previousTexture) {
      this.dispose(false);
      return { ok: false, gpuTier: this.gpuTier, floatFbo: false };
    }

    this.lookupUniformLocations(context);
    this.bindStaticSamplers(context);
    this.renderOnce();

    return {
      ok: true,
      gpuTier: this.gpuTier,
      floatFbo: this.floatFboSupported,
    };
  }

  setTargetFps(fps: number): void {
    this.targetFps = clamp(Math.round(fps), 1, 60);
  }

  setKeyHsl(hsl: [number, number, number]): void {
    this.keyHsl = [hsl[0], hsl[1], hsl[2]];
    if (this.shouldRenderStatic()) {
      this.renderOnce();
    }
  }

  setBpm(bpm: number): void {
    if (Number.isFinite(bpm) && bpm > 0) {
      this.bpm = clamp(bpm, 40, 220);
    }
  }

  setMotionStyle(style: WebGLMotionStyle, instant = false): void {
    const nextIndex = motionStyleIndex(style);
    if (nextIndex === this.activeMotionIndex) return;
    this.prevMotionIndex = this.motionBlend >= 0.5 ? this.activeMotionIndex : this.prevMotionIndex;
    this.activeMotionIndex = nextIndex;
    if (instant || this.shouldRenderStatic()) {
      this.motionBlend = 1;
      this.prevMotionIndex = this.activeMotionIndex;
      this.renderOnce();
      return;
    }
    this.motionBlend = 0;
    this.motionTransitionStarted = performance.now();
    this.pulse();
  }

  setArtworkBitmap(source: AmbientArtworkSource): void {
    const gl = this.gl;
    if (!gl || this.disposed || !this.currentTexture || !this.previousTexture) return;

    const now = performance.now();
    const isRapid =
      this.lastImageChangeTime > 0 && now - this.lastImageChangeTime < RAPID_SKIP_THRESHOLD_MS;
    this.lastImageChangeTime = now;
    this.effectiveTransitionDuration = isRapid ? RAPID_TRANSITION_MS : TRANSITION_MS;

    if (this.hasArtwork) {
      const temp = this.previousTexture;
      this.previousTexture = this.currentTexture;
      this.currentTexture = temp;
      this.hasPrevious = true;
      this.transitionProgress = 0;
      this.transitionStarted = now;
    } else {
      this.hasPrevious = false;
      this.transitionProgress = 1;
    }

    gl.bindTexture(gl.TEXTURE_2D, this.currentTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.hasArtwork = true;
    this.pulse();

    if (this.shouldRenderStatic()) {
      this.transitionProgress = 1;
      this.hasPrevious = false;
      this.renderOnce();
    }
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (this.shouldRenderStatic()) {
      this.stop();
    } else {
      this.start();
    }
  }

  setReducedMotion(reduced: boolean): void {
    if (this.reducedMotion === reduced) return;
    this.reducedMotion = reduced;
    if (this.reducedMotion) {
      this.stop();
      this.transitionProgress = 1;
      this.motionBlend = 1;
      this.hasPrevious = false;
      this.renderOnce();
    } else if (!this.paused) {
      this.start();
    }
  }

  pulse(): void {
    this.pulseCounter = Math.min(this.pulseCounter + 2, 6);
  }

  renderOnce(): void {
    this.renderFrame(0);
  }

  start(): void {
    if (this.disposed || this.frameRequest !== 0 || this.shouldRenderStatic()) return;
    this.lastFrameStamp = 0;
    this.lastRenderStamp = 0;
    this.frameBudget = 0;
    this.frameRequest = globalThis.requestAnimationFrame(this.draw);
  }

  stop(): void {
    if (this.frameRequest !== 0) {
      globalThis.cancelAnimationFrame(this.frameRequest);
      this.frameRequest = 0;
    }
    this.lastFrameStamp = 0;
    this.lastRenderStamp = 0;
    this.frameBudget = 0;
  }

  dispose(loseContext = true): void {
    this.disposed = true;
    this.stop();

    const gl = this.gl;
    if (gl) {
      if (this.currentTexture) gl.deleteTexture(this.currentTexture);
      if (this.previousTexture) gl.deleteTexture(this.previousTexture);
      if (this.fboScene) {
        gl.deleteTexture(this.fboScene.tex);
        gl.deleteFramebuffer(this.fboScene.fbo);
      }
      if (this.fboOsc) {
        gl.deleteTexture(this.fboOsc.tex);
        gl.deleteFramebuffer(this.fboOsc.fbo);
      }
      if (this.fboBlurA) {
        gl.deleteTexture(this.fboBlurA.tex);
        gl.deleteFramebuffer(this.fboBlurA.fbo);
      }
      if (this.fboBlurB) {
        gl.deleteTexture(this.fboBlurB.tex);
        gl.deleteFramebuffer(this.fboBlurB.fbo);
      }
      if (this.vbo) gl.deleteBuffer(this.vbo);
      if (this.vao) gl.deleteVertexArray(this.vao);
      if (this.sceneProgram) gl.deleteProgram(this.sceneProgram);
      if (this.oscillationProgram) gl.deleteProgram(this.oscillationProgram);
      if (this.downsampleProgram) gl.deleteProgram(this.downsampleProgram);
      if (this.blurProgram) gl.deleteProgram(this.blurProgram);
      if (this.finalProgram) gl.deleteProgram(this.finalProgram);

      if (loseContext) {
        try {
          gl.getExtension('WEBGL_lose_context')?.loseContext();
        } catch {
          // Ignore teardown errors
        }
      }
    }

    this.currentTexture = null;
    this.previousTexture = null;
    this.fboScene = null;
    this.fboOsc = null;
    this.fboBlurA = null;
    this.fboBlurB = null;
    this.vbo = null;
    this.vao = null;
    this.sceneProgram = null;
    this.oscillationProgram = null;
    this.downsampleProgram = null;
    this.blurProgram = null;
    this.finalProgram = null;
    this.gl = null;
  }

  private shouldRenderStatic(): boolean {
    return this.disposed || this.paused || this.reducedMotion;
  }

  private detectGpuTier(gl: WebGL2RenderingContext): AmbientGpuTier {
    try {
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        const renderer = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) ?? '');
        if (SOFTWARE_GPU_RE.test(renderer)) {
          return 'software';
        }
      }
    } catch {
      return 'hardware';
    }
    return 'hardware';
  }

  private compileShader(type: number, source: string): WebGLShader | null {
    const gl = this.gl;
    if (!gl) return null;
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  private linkProgram(vsSrc: string, fsSrc: string): WebGLProgram | null {
    const gl = this.gl;
    if (!gl) return null;
    const vs = this.compileShader(gl.VERTEX_SHADER, vsSrc);
    const fs = this.compileShader(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return null;
    }
    const prog = gl.createProgram();
    if (!prog) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return null;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return null;
    }
    return prog;
  }

  private createArtworkTexture(gl: WebGL2RenderingContext): WebGLTexture | null {
    const tex = gl.createTexture();
    if (!tex) return null;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([11, 11, 13, 255]),
    );
    return tex;
  }

  private createFbo(
    width: number,
    height: number,
    wrapMode: number,
    tryFloat: boolean,
  ): { target: FboTarget; isFloat: boolean } | null {
    const gl = this.gl;
    if (!gl) return null;

    const attempts: Array<{ internalFormat: number; type: number; isFloat: boolean }> = tryFloat
      ? [
          { internalFormat: gl.RGBA16F, type: gl.HALF_FLOAT, isFloat: true },
          { internalFormat: gl.RGBA8, type: gl.UNSIGNED_BYTE, isFloat: false },
        ]
      : [{ internalFormat: gl.RGBA8, type: gl.UNSIGNED_BYTE, isFloat: false }];

    for (const attempt of attempts) {
      const tex = gl.createTexture();
      const fbo = gl.createFramebuffer();
      if (!tex || !fbo) {
        if (tex) gl.deleteTexture(tex);
        if (fbo) gl.deleteFramebuffer(fbo);
        continue;
      }

      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapMode);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapMode);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        attempt.internalFormat,
        width,
        height,
        0,
        gl.RGBA,
        attempt.type,
        null,
      );

      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      if (status === gl.FRAMEBUFFER_COMPLETE) {
        return { target: { fbo, tex }, isFloat: attempt.isFloat };
      }

      gl.deleteTexture(tex);
      gl.deleteFramebuffer(fbo);
    }

    return null;
  }

  private lookupUniformLocations(gl: WebGL2RenderingContext): void {
    const sp = this.sceneProgram!;
    this.uCurrArtLoc = gl.getUniformLocation(sp, 'u_currentArtwork');
    this.uPrevArtLoc = gl.getUniformLocation(sp, 'u_previousArtwork');
    this.uTransProgLoc = gl.getUniformLocation(sp, 'u_transitionProgress');
    this.uHasPrevLoc = gl.getUniformLocation(sp, 'u_hasPrevious');
    this.uHasArtLoc = gl.getUniformLocation(sp, 'u_hasArtwork');
    this.uBaseCol0Loc = gl.getUniformLocation(sp, 'u_baseCol0');
    this.uBaseCol1Loc = gl.getUniformLocation(sp, 'u_baseCol1');
    this.uLayerGeoLoc = gl.getUniformLocation(sp, 'u_layerGeo');
    this.uImgScaleLoc = gl.getUniformLocation(sp, 'u_imgScale');

    const op = this.oscillationProgram!;
    this.uOscSourceLoc = gl.getUniformLocation(op, 'u_source');
    this.uOscTimeLoc = gl.getUniformLocation(op, 'u_time');
    this.uOscPhaseLoc = gl.getUniformLocation(op, 'u_oscPhase');
    this.uOscSpeedLoc = gl.getUniformLocation(op, 'u_speed');
    this.uOscFreqLoc = gl.getUniformLocation(op, 'u_freq');
    this.uOscScaleLoc = gl.getUniformLocation(op, 'u_scale');
    this.uOscMotionStyleLoc = gl.getUniformLocation(op, 'u_motionStyle');
    this.uOscPrevMotionStyleLoc = gl.getUniformLocation(op, 'u_prevMotionStyle');
    this.uOscMotionBlendLoc = gl.getUniformLocation(op, 'u_motionBlend');

    const dp = this.downsampleProgram!;
    this.uDownsampleSourceLoc = gl.getUniformLocation(dp, 'u_source');
    this.uDownsampleOffsetLoc = gl.getUniformLocation(dp, 'u_offset');

    const bp = this.blurProgram!;
    this.uBlurSourceLoc = gl.getUniformLocation(bp, 'u_source');
    this.uBlurDirLoc = gl.getUniformLocation(bp, 'u_direction');

    const fp = this.finalProgram!;
    this.uFinalSourceLoc = gl.getUniformLocation(fp, 'u_source');
    this.uFinalSourceSizeLoc = gl.getUniformLocation(fp, 'u_sourceSize');
    this.uFinalBreathingLoc = gl.getUniformLocation(fp, 'u_breathingScale');
    this.uFinalGradRotLoc = gl.getUniformLocation(fp, 'u_gradientRotation');
    this.uFinalTimeLoc = gl.getUniformLocation(fp, 'u_time');
  }

  private bindStaticSamplers(gl: WebGL2RenderingContext): void {
    gl.useProgram(this.sceneProgram);
    gl.uniform1i(this.uCurrArtLoc, 0);
    gl.uniform1i(this.uPrevArtLoc, 1);
    gl.uniform1f(this.uImgScaleLoc, this.imgScale);

    gl.useProgram(this.oscillationProgram);
    gl.uniform1i(this.uOscSourceLoc, 0);

    gl.useProgram(this.downsampleProgram);
    gl.uniform1i(this.uDownsampleSourceLoc, 0);
    gl.uniform2f(this.uDownsampleOffsetLoc, 1.0 / SCENE_RES, 1.0 / SCENE_RES);

    gl.useProgram(this.blurProgram);
    gl.uniform1i(this.uBlurSourceLoc, 0);

    gl.useProgram(this.finalProgram);
    gl.uniform1i(this.uFinalSourceLoc, 0);
    gl.uniform2f(this.uFinalSourceSizeLoc, BLUR_RES, BLUR_RES);
  }

  private setLayerGeo(idx: number, ox: number, oy: number, scale: number, angle: number): void {
    const base = idx * 4;
    const invScale = scale !== 0 ? 1 / scale : 0;
    this.layerGeoData[base] = ox;
    this.layerGeoData[base + 1] = oy;
    this.layerGeoData[base + 2] = Math.cos(-angle) * invScale;
    this.layerGeoData[base + 3] = Math.sin(-angle) * invScale;
  }

  private renderFrame(deltaSeconds: number): void {
    const gl = this.gl;
    if (
      !gl ||
      !this.sceneProgram ||
      !this.oscillationProgram ||
      !this.downsampleProgram ||
      !this.blurProgram ||
      !this.finalProgram ||
      !this.vao ||
      !this.fboScene ||
      !this.fboOsc ||
      !this.fboBlurA ||
      !this.fboBlurB
    ) {
      return;
    }

    if (this.transitionProgress < 1) {
      const elapsed = performance.now() - this.transitionStarted;
      const linear = Math.min(elapsed / Math.max(1, this.effectiveTransitionDuration), 1);
      this.transitionProgress = easeInOutCubic(linear);
      if (linear >= 1) this.hasPrevious = false;
    }

    if (this.motionBlend < 1) {
      const elapsed = performance.now() - this.motionTransitionStarted;
      const linear = Math.min(elapsed / MOTION_TRANSITION_MS, 1);
      this.motionBlend = easeInOutCubic(linear);
      if (linear >= 1) {
        this.motionBlend = 1;
        this.prevMotionIndex = this.activeMotionIndex;
      }
    }

    const tempoScale = this.bpm / 120;
    this.time += deltaSeconds * tempoScale;
    this.gradientRotation += deltaSeconds * 0.14 * tempoScale;

    const oscSpeed = 0.35 * clamp(tempoScale, 1, 2);
    this.oscPhase += deltaSeconds * tempoScale * oscSpeed;
    const freq = 0.16 * this.rotation;
    const oscScale = (64 / 512) * 1.35;

    this.breathingPhase += deltaSeconds * (this.bpm / 60) * Math.PI;
    this.breathingScale = 1 + Math.sin(this.breathingPhase) * 0.05;

    this.pulseCounter = Math.max(0, this.pulseCounter - deltaSeconds * 2);

    const rotStep =
      ROTATION_DIRECTION * clamp(this.pulseCounter * 2, 1, 10) * this.rotationDirection * tempoScale;
    this.rotation += rotStep * deltaSeconds * ANIMATION_FRAMERATE * this.breathingScale;
    if (Math.abs(this.rotation) > Math.PI * 2) this.rotationDirection *= -1;

    const [h, s] = this.keyHsl;
    const baseHueNorm = ((((h + Math.sin(this.time * 0.3) * 18.0) / 360.0) % 1) + 1) % 1;
    const baseSat = clamp(s / 100.0, 0.08, 0.25);
    hslToRgbInto(this.baseCol0, baseHueNorm, baseSat, 0.02);
    hslToRgbInto(this.baseCol1, (baseHueNorm + 0.25) % 1, Math.max(0.03, baseSat - 0.05), 0.01);

    if (this.hasArtwork) {
      let orbitBoost = orbitBoostFor(this.activeMotionIndex);
      let pulseBoost = pulseBoostFor(this.activeMotionIndex, this.time);
      let driftX = driftUvXFor(this.activeMotionIndex, this.time);
      let driftY = driftUvYFor(this.activeMotionIndex, this.time);

      if (this.motionBlend < 0.999 && Math.abs(this.activeMotionIndex - this.prevMotionIndex) >= 0.1) {
        const prevOrbit = orbitBoostFor(this.prevMotionIndex);
        const prevPulse = pulseBoostFor(this.prevMotionIndex, this.time);
        const prevDriftX = driftUvXFor(this.prevMotionIndex, this.time);
        const prevDriftY = driftUvYFor(this.prevMotionIndex, this.time);
        orbitBoost = prevOrbit + (orbitBoost - prevOrbit) * this.motionBlend;
        pulseBoost = prevPulse + (pulseBoost - prevPulse) * this.motionBlend;
        driftX = prevDriftX + (driftX - prevDriftX) * this.motionBlend;
        driftY = prevDriftY + (driftY - prevDriftY) * this.motionBlend;
      }

      const floatSpeed = 0.5;
      // 3 Cider-style parallax layers with golden-angle phases
      for (let i = 0; i < 3; i++) {
        const phase = i * 2.39996;
        const ox = 0.1 + i * 0.15 + Math.sin(this.time * floatSpeed * 0.5 + phase) * 0.08 + driftX * (0.35 + i * 0.2);
        const oy = 0.1 + i * 0.15 + Math.cos(this.time * floatSpeed * 0.5 + phase) * 0.06 + driftY * (0.35 + i * 0.2);
        this.setLayerGeo(
          i,
          ox,
          oy,
          this.imgScale * (1.45 + i * 0.35) * this.breathingScale * pulseBoost,
          this.rotation * 0.5 * orbitBoost + i * 0.15,
        );
      }

      // Layer 3: primary center drifting layer
      this.setLayerGeo(
        3,
        Math.sin(this.time * floatSpeed) * 0.05 + driftX * 0.5,
        Math.cos(this.time * floatSpeed) * 0.04 + driftY * 0.5,
        this.imgScale * 1.15 * this.breathingScale * pulseBoost,
        this.rotation * orbitBoost + Math.sin(this.time * 0.5) * 0.02,
      );

      // Layer 4: secondary counter-rotating layer
      this.setLayerGeo(
        4,
        0.3 + Math.sin(this.time * floatSpeed + 1.0) * 0.06 - driftX * 0.45,
        0.3 + Math.cos(this.time * floatSpeed + 1.0) * 0.05 - driftY * 0.45,
        this.imgScale * this.breathingScale * pulseBoost,
        -this.rotation * 0.55 * orbitBoost + Math.sin(this.time * 0.7 + 1.0) * 0.02,
      );

      // Layer 5: tertiary drifting layer
      this.setLayerGeo(
        5,
        -0.2 + Math.sin(this.time * 0.4 * orbitBoost) * 0.07 + driftX * 0.35,
        0.4 + Math.cos(this.time * 0.3 * orbitBoost) * 0.05 + driftY * 0.35,
        this.imgScale * 0.9 * this.breathingScale * pulseBoost,
        this.rotation * 0.8 * orbitBoost + Math.sin(this.time * 0.8 + 2.0) * 0.02,
      );

      // Layer 6: fourth opposing accent layer
      this.setLayerGeo(
        6,
        0.4 + Math.sin(this.time * 0.35 + 3.0) * 0.08 - driftX * 0.3,
        -0.1 + Math.cos(this.time * 0.25 + 3.0) * 0.06 - driftY * 0.3,
        this.imgScale * 1.1 * this.breathingScale * pulseBoost,
        this.rotation * 1.4 * orbitBoost + Math.sin(this.time * 0.6 + 3.0) * 0.02,
      );
    }

    gl.bindVertexArray(this.vao);

    // Pass 1: Pre-graded full-bleed multi-layer artwork composition (256x256 -> fboScene)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboScene.fbo);
    gl.viewport(0, 0, SCENE_RES, SCENE_RES);
    gl.useProgram(this.sceneProgram);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.currentTexture);
    if (this.hasPrevious && this.previousTexture) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.previousTexture);
    }

    gl.uniform1f(this.uTransProgLoc, this.transitionProgress);
    gl.uniform1f(this.uHasPrevLoc, this.hasPrevious ? 1.0 : 0.0);
    gl.uniform1f(this.uHasArtLoc, this.hasArtwork ? 1.0 : 0.0);
    gl.uniform3f(this.uBaseCol0Loc, this.baseCol0[0], this.baseCol0[1], this.baseCol0[2]);
    gl.uniform3f(this.uBaseCol1Loc, this.baseCol1[0], this.baseCol1[1], this.baseCol1[2]);
    if (this.hasArtwork) gl.uniform4fv(this.uLayerGeoLoc, this.layerGeoData);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Pass 2: Post-composition liquid oscillation / motion warp (256x256 -> fboOsc)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboOsc.fbo);
    gl.viewport(0, 0, SCENE_RES, SCENE_RES);
    gl.useProgram(this.oscillationProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fboScene.tex);
    gl.uniform1f(this.uOscTimeLoc, this.time);
    gl.uniform1f(this.uOscPhaseLoc, this.oscPhase);
    gl.uniform1f(this.uOscSpeedLoc, oscSpeed);
    gl.uniform1f(this.uOscFreqLoc, freq);
    gl.uniform1f(this.uOscScaleLoc, oscScale);
    gl.uniform1f(this.uOscMotionStyleLoc, this.activeMotionIndex);
    gl.uniform1f(this.uOscPrevMotionStyleLoc, this.prevMotionIndex);
    gl.uniform1f(this.uOscMotionBlendLoc, this.motionBlend);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Pass 3: 4-tap bilinear pre-filter downsample (256x256 -> 128x128 fboBlurA)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboBlurA.fbo);
    gl.viewport(0, 0, BLUR_RES, BLUR_RES);
    gl.useProgram(this.downsampleProgram);
    gl.bindTexture(gl.TEXTURE_2D, this.fboOsc.tex);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Pass 4: Single clean separable 9-tap Gaussian H+V pass (128x128)
    const blurStep = 0.72 / BLUR_RES;
    gl.useProgram(this.blurProgram);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboBlurB.fbo);
    gl.bindTexture(gl.TEXTURE_2D, this.fboBlurA.tex);
    gl.uniform2f(this.uBlurDirLoc, blurStep, 0.0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboBlurA.fbo);
    gl.bindTexture(gl.TEXTURE_2D, this.fboBlurB.tex);
    gl.uniform2f(this.uBlurDirLoc, 0.0, blurStep);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Pass 5: C2 Cubic B-Spline upscale + breathing zoom + counter-rotating bloom + IGN dither (512x512)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.outputRes, this.outputRes);
    gl.useProgram(this.finalProgram);
    gl.bindTexture(gl.TEXTURE_2D, this.fboBlurA.tex);
    gl.uniform1f(this.uFinalBreathingLoc, this.breathingScale);
    gl.uniform1f(this.uFinalGradRotLoc, this.gradientRotation);
    gl.uniform1f(this.uFinalTimeLoc, this.time);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.bindVertexArray(null);
  }

  private readonly draw = (timestamp: number): void => {
    this.frameRequest = 0;
    if (this.shouldRenderStatic()) return;

    if (this.lastFrameStamp === 0) this.lastFrameStamp = timestamp;
    this.frameBudget += timestamp - this.lastFrameStamp;
    this.lastFrameStamp = timestamp;

    const interval = 1000 / this.targetFps;
    if (this.frameBudget + 0.5 < interval) {
      this.frameRequest = globalThis.requestAnimationFrame(this.draw);
      return;
    }
    this.frameBudget = Math.min(this.frameBudget - interval, interval);

    const sinceRender = this.lastRenderStamp === 0 ? interval : timestamp - this.lastRenderStamp;
    this.lastRenderStamp = timestamp;
    this.renderFrame(Math.min(0.1, sinceRender / 1000));
    this.frameRequest = globalThis.requestAnimationFrame(this.draw);
  };
}
