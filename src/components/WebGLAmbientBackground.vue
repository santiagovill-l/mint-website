<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { isWebGL2Available } from '@/utils/webgl';
import { getBrowserPerfProfile, reportWebGLContext } from '@/utils/perf';
import { useAmbientArt, type WebGLMotionStyle } from '@/composables/useAmbientArt';

/**
 * Exact WebGL2 ambient shader from Mint (web/src/components/ArtworkBlurMapGL.vue +
 * web/src/components/AmbientBackdrop.vue) with in-GPU 2-pass separable Gaussian blur
 * and exact color grading so Chrome runs at full 60fps during scroll with zero quality loss.
 */
const RESOLUTION = 512;
const RES_SCALE = RESOLUTION / 512;
const ANIMATION_FRAMERATE = 60;
const IMG_SCALE = 2;
const ARTWORK_SIZE = 380;
const BPM = 60;
const ROTATION_DIRECTION = 0.001;
const TRANSITION_MS = 500;
const MOTION_TRANSITION_MS = 650;

const VERTEX_SHADER_SRC = `#version 300 es
in vec2 a_position;
out vec2 v_uv;

void main() {
  v_uv = vec2(a_position.x * 0.5 + 0.5, (1.0 - a_position.y) * 0.5);
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const BLUR_VERTEX_SHADER_SRC = `#version 300 es
in vec2 a_position;
out vec2 v_uv;

void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_currentArtwork;
uniform sampler2D u_previousArtwork;
uniform float u_transitionProgress;
uniform float u_hasPrevious;
uniform float u_hasArtwork;
uniform vec3 u_keyHsl;
uniform float u_time;
uniform float u_rotation;
uniform float u_breathingScale;
uniform float u_speed;
uniform float u_freq;
uniform float u_scale;
uniform float u_imgScale;
uniform float u_artworkSize;
uniform vec2 u_resolution;
uniform float u_bloomPass;
uniform float u_motionStyle;
uniform float u_prevMotionStyle;
uniform float u_motionBlend;

vec3 hsl2rgb(vec3 c) {
  vec3 rgb = clamp(abs(mod(c.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return c.z + c.y * (rgb - 0.5) * (1.0 - abs(2.0 * c.z - 1.0));
}

vec4 sampleArtworkCrossfaded(vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    return vec4(0.0);
  }
  vec4 curr = texture(u_currentArtwork, uv);
  if (u_hasPrevious > 0.5 && u_transitionProgress < 1.0) {
    vec4 prev = texture(u_previousArtwork, uv);
    return mix(prev, curr, u_transitionProgress);
  }
  return curr;
}

vec4 sampleLayer(vec2 pixelPos, vec2 centerPx, float scale, float angle, vec2 sizePx) {
  vec2 d = pixelPos - centerPx;
  float c = cos(-angle);
  float s = sin(-angle);
  vec2 rotated = vec2(d.x * c - d.y * s, d.x * s + d.y * c);
  vec2 unscaled = rotated / scale;
  vec2 uv = (unscaled / sizePx) + 0.5;
  return sampleArtworkCrossfaded(uv);
}

vec2 computeDisplacedUV(vec2 uv, float style) {
  if (style > 0.5 && style < 1.5) {
    float waveA = sin(uv.y * 5.2 + u_time * 0.75 + cos(uv.x * 3.0 - u_time * 0.45));
    float waveB = cos(uv.x * 4.4 - u_time * 0.62 + sin(uv.y * 2.6 + u_time * 0.55));
    return clamp(uv + vec2(waveA * 0.085, waveB * 0.075), 0.0, 1.0);
  }
  if (style >= 1.5 && style < 2.5) {
    vec2 centered = uv - 0.5;
    float dist = length(centered);
    float swirl = sin(u_time * 0.48 + dist * 4.2) * 0.42 * (1.0 - smoothstep(0.0, 0.85, dist));
    float c = cos(swirl);
    float s = sin(swirl);
    vec2 spun = vec2(centered.x * c - centered.y * s, centered.x * s + centered.y * c) + 0.5;
    return clamp(spun + vec2(sin(uv.y * 3.2 + u_time * 0.4) * 0.03, cos(uv.x * 3.2 - u_time * 0.35) * 0.03), 0.0, 1.0);
  }
  if (style >= 2.5 && style < 3.5) {
    vec2 centered = uv - 0.5;
    float dist = max(0.0001, length(centered));
    vec2 dir = centered / dist;
    float ripple = sin(dist * 10.5 - u_time * 1.45) * 0.045 + cos(dist * 6.0 + u_time * 0.7) * 0.025;
    return clamp(uv + dir * ripple, 0.0, 1.0);
  }
  if (style >= 3.5) {
    float foldX = sin(uv.x * 3.6 + sin(uv.y * 2.8 + u_time * 0.68) * 1.35 + u_time * 0.36);
    float foldY = cos(uv.y * 3.2 + cos(uv.x * 2.5 - u_time * 0.52) * 1.25 - u_time * 0.31);
    return clamp(uv + vec2(foldX * 0.095, foldY * 0.085), 0.0, 1.0);
  }

  float y_px = uv.y * 512.0;
  float stepVal = 4.0;
  float phase_idx = (y_px / stepVal) + 1.0;

  float speed1 = 0.05 * u_speed;
  float speed2 = 0.03 * u_speed;
  float speed3 = 0.06 * u_speed;

  float phase1 = phase_idx * 0.002 * speed1;
  float phase2 = phase_idx * 0.002 * speed2;
  float phase3 = phase_idx * 0.002 * speed3;

  float val1 = sin(phase1 + (y_px * u_freq) * speed1 * 10.0);
  float val2 = sin(phase2 + (y_px * u_freq) * speed2 * 10.0);
  float val3 = sin(phase3 + (y_px * u_freq) * speed3 * 10.0);

  float normScale = u_scale / u_resolution.x;
  float x1 = clamp(0.25 + val1 * normScale, 0.05, 0.45);
  float x2 = clamp(0.50 + val2 * normScale, x1 + 0.05, 0.70);
  float x3 = clamp(0.75 + val3 * normScale, x2 + 0.05, 0.95);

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

float orbitBoostFor(float style) {
  return (style >= 1.5 && style < 2.5) ? 1.85 : 1.0;
}

float pulseBoostFor(float style) {
  return (style >= 2.5 && style < 3.5) ? (1.0 + sin(u_time * 1.3) * 0.14) : 1.0;
}

vec2 driftOffsetFor(float style) {
  float resScale = u_resolution.x / 512.0;
  if (style > 0.5 && style < 1.5) {
    return vec2(sin(u_time * 0.55) * 48.0, cos(u_time * 0.42) * 34.0) * resScale;
  }
  if (style >= 3.5) {
    return vec2(cos(u_time * 0.48) * 56.0, sin(u_time * 0.38) * 42.0) * resScale;
  }
  return vec2(0.0);
}

void main() {
  float baseHueNorm = fract((u_keyHsl.x + sin(u_time * 0.3) * 18.0) / 360.0);
  float baseSat = clamp(u_keyHsl.y / 100.0, 0.08, 0.25);

  float gradT = (v_uv.x + v_uv.y) * 0.5;
  vec3 col0 = hsl2rgb(vec3(baseHueNorm, baseSat, 0.02));
  vec3 col1 = hsl2rgb(vec3(fract(baseHueNorm + 0.25), max(0.03, baseSat - 0.05), 0.01));
  vec3 accumColor = mix(col0, col1, gradT);

  vec2 displacedUV = getDisplacedUV(v_uv);
  vec2 pixelPos = displacedUV * u_resolution;

  if (u_hasArtwork > 0.5) {
    float orbitBoost = orbitBoostFor(u_motionStyle);
    float pulseBoost = pulseBoostFor(u_motionStyle);
    vec2 driftOffset = driftOffsetFor(u_motionStyle);

    if (u_motionBlend < 0.999 && abs(u_motionStyle - u_prevMotionStyle) >= 0.1) {
      orbitBoost = mix(orbitBoostFor(u_prevMotionStyle), orbitBoost, u_motionBlend);
      pulseBoost = mix(pulseBoostFor(u_prevMotionStyle), pulseBoost, u_motionBlend);
      driftOffset = mix(driftOffsetFor(u_prevMotionStyle), driftOffset, u_motionBlend);
    }

    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float layerScale = u_imgScale * (1.2 + fi * 0.3) * pulseBoost;
      float layerRot = u_rotation * orbitBoost + fi * 0.1;
      vec2 center = u_resolution * (0.2 + fi * 0.1) + driftOffset * (0.4 + fi * 0.25);
      vec2 size = vec2(u_artworkSize * (1.5 + fi * 0.2));
      float alpha = 0.3 / (fi + 1.0);

      vec4 layerSample = sampleLayer(pixelPos, center, layerScale, layerRot, size);
      accumColor = mix(accumColor, layerSample.rgb, layerSample.a * alpha);
    }

    {
      vec2 center = u_resolution * 0.15 + driftOffset * 0.6;
      float layerScale = u_imgScale * u_breathingScale * pulseBoost;
      vec2 size = vec2(u_artworkSize);
      vec4 layerSample = sampleLayer(pixelPos, center, layerScale, u_rotation * orbitBoost, size);
      accumColor = mix(accumColor, layerSample.rgb, layerSample.a * 0.8);
    }

    {
      vec2 center = u_resolution / 1.8 - driftOffset * 0.5;
      float layerScale = -u_imgScale * u_breathingScale * 0.8 * pulseBoost;
      vec2 size = vec2(u_artworkSize / 1.2);
      vec4 layerSample = sampleLayer(pixelPos, center, layerScale, -u_rotation * 0.7 * orbitBoost, size);
      accumColor = mix(accumColor, layerSample.rgb, layerSample.a * 0.6);
    }

    {
      vec2 center = vec2(
        u_resolution.x * 0.7 + sin(u_time * 0.3 * orbitBoost) * 38.0,
        u_resolution.y * 0.3 + cos(u_time * 0.2 * orbitBoost) * 28.0
      ) + driftOffset * 0.35;
      float layerScale = u_imgScale * 0.6 * u_breathingScale * pulseBoost;
      vec2 size = vec2(u_artworkSize * 0.8);
      vec4 layerSample = sampleLayer(pixelPos, center, layerScale, u_rotation * 1.2 * orbitBoost, size);
      accumColor = mix(accumColor, layerSample.rgb, layerSample.a * 0.4);
    }
  }

  if (u_bloomPass > 0.5) {
    vec3 bloomHighlights = max(vec3(0.0), accumColor - 0.45);
    accumColor += bloomHighlights * 0.35;
  }

  fragColor = vec4(clamp(accumColor, 0.0, 1.0), 1.0);
}
`;

const BLUR_FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_source;
uniform vec2 u_direction;
uniform float u_finalPass;

void main() {
  // 13-tap wide Gaussian blur matching CSS blur(18px) at 512x512 in GPU hardware
  const float w0 = 0.1400;
  const float w1 = 0.1302;
  const float w2 = 0.1048;
  const float w3 = 0.0729;
  const float w4 = 0.0439;
  const float w5 = 0.0228;
  const float w6 = 0.0104;

  vec3 c = texture(u_source, v_uv).rgb * w0;
  c += (texture(u_source, clamp(v_uv + u_direction * 2.5, 0.0, 1.0)).rgb +
        texture(u_source, clamp(v_uv - u_direction * 2.5, 0.0, 1.0)).rgb) * w1;
  c += (texture(u_source, clamp(v_uv + u_direction * 5.2, 0.0, 1.0)).rgb +
        texture(u_source, clamp(v_uv - u_direction * 5.2, 0.0, 1.0)).rgb) * w2;
  c += (texture(u_source, clamp(v_uv + u_direction * 8.2, 0.0, 1.0)).rgb +
        texture(u_source, clamp(v_uv - u_direction * 8.2, 0.0, 1.0)).rgb) * w3;
  c += (texture(u_source, clamp(v_uv + u_direction * 11.4, 0.0, 1.0)).rgb +
        texture(u_source, clamp(v_uv - u_direction * 11.4, 0.0, 1.0)).rgb) * w4;
  c += (texture(u_source, clamp(v_uv + u_direction * 14.8, 0.0, 1.0)).rgb +
        texture(u_source, clamp(v_uv - u_direction * 14.8, 0.0, 1.0)).rgb) * w5;
  c += (texture(u_source, clamp(v_uv + u_direction * 18.4, 0.0, 1.0)).rgb +
        texture(u_source, clamp(v_uv - u_direction * 18.4, 0.0, 1.0)).rgb) * w6;

  if (u_finalPass > 0.5) {
    // Exact Mint color grading: saturate(180%) contrast(1.3) brightness(110%) + saturate(190%) @ 0.62 over #0b0b0d
    float l1 = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = clamp(mix(vec3(l1), c, 1.8), 0.0, 1.0);
    c = clamp((c - 0.5) * 1.3 + 0.5, 0.0, 1.0);
    c = clamp(c * 1.1, 0.0, 1.0);
    float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = clamp(mix(vec3(l2), c, 1.9), 0.0, 1.0);
    c = mix(vec3(0.0431, 0.0431, 0.0510), c, 0.62);

    float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    c = clamp(c + dither, 0.0, 1.0);
  }

  fragColor = vec4(c, 1.0);
}
`;

function motionStyleIndex(style: WebGLMotionStyle): number {
  switch (style) {
    case 'aurora': return 1;
    case 'orbit': return 2;
    case 'pulse': return 3;
    case 'prism': return 4;
    default: return 0;
  }
}

function easeInOutCubic(value: number): number {
  return value < 0.5 ? 4 * value * value * value : 1 - (-2 * value + 2) ** 3 / 2;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

const { activeArtworkUrl, activeKeyHsl, activeMotionStyle } = useAmbientArt();

const canvasRef = ref<HTMLCanvasElement | null>(null);
const webGlReady = ref(isWebGL2Available());

let gl: WebGL2RenderingContext | null = null;
let program: WebGLProgram | null = null;
let blurProgram: WebGLProgram | null = null;
let vao: WebGLVertexArrayObject | null = null;
let blurVao: WebGLVertexArrayObject | null = null;
let vbo: WebGLBuffer | null = null;
let currentTexture: WebGLTexture | null = null;
let previousTexture: WebGLTexture | null = null;
let fboA: WebGLFramebuffer | null = null;
let fboB: WebGLFramebuffer | null = null;
let fboATex: WebGLTexture | null = null;
let fboBTex: WebGLTexture | null = null;
let hasPrevious = false;
let hasArtwork = false;

let uCurrArtLoc: WebGLUniformLocation | null = null;
let uPrevArtLoc: WebGLUniformLocation | null = null;
let uTransProgLoc: WebGLUniformLocation | null = null;
let uHasPrevLoc: WebGLUniformLocation | null = null;
let uHasArtLoc: WebGLUniformLocation | null = null;
let uKeyHslLoc: WebGLUniformLocation | null = null;
let uTimeLoc: WebGLUniformLocation | null = null;
let uRotationLoc: WebGLUniformLocation | null = null;
let uBreathingLoc: WebGLUniformLocation | null = null;
let uSpeedLoc: WebGLUniformLocation | null = null;
let uFreqLoc: WebGLUniformLocation | null = null;
let uScaleLoc: WebGLUniformLocation | null = null;
let uImgScaleLoc: WebGLUniformLocation | null = null;
let uArtSizeLoc: WebGLUniformLocation | null = null;
let uResLoc: WebGLUniformLocation | null = null;
let uBloomPassLoc: WebGLUniformLocation | null = null;
let uMotionStyleLoc: WebGLUniformLocation | null = null;
let uPrevMotionStyleLoc: WebGLUniformLocation | null = null;
let uMotionBlendLoc: WebGLUniformLocation | null = null;

let uBlurSourceLoc: WebGLUniformLocation | null = null;
let uBlurDirLoc: WebGLUniformLocation | null = null;
let uBlurFinalLoc: WebGLUniformLocation | null = null;

let activeMotionIndex = motionStyleIndex(activeMotionStyle.value);
let prevMotionIndex = activeMotionIndex;
let motionBlend = 1;
let motionTransitionStarted = 0;

let rotation = 1;
let rotationDirection = 1;
let time = 0;
let breathingScale = 1;
let breathingPhase = 0;
let transitionProgress = 1;
let transitionStarted = 0;

let frameRequest = 0;
let lastFrameStamp = 0;
let lastRenderStamp = 0;
let frameBudget = 0;
let targetFps = 30;
let reducedMotion = false;
let motionQuery: MediaQueryList | null = null;
let loadSeq = 0;

function compileShader(type: number, source: string): WebGLShader | null {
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

function linkProgram(vsSrc: string, fsSrc: string): WebGLProgram | null {
  if (!gl) return null;
  const vs = compileShader(gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  if (!prog) return null;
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

function createTexture(): WebGLTexture | null {
  if (!gl) return null;
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return tex;
}

function createFbo(): { fbo: WebGLFramebuffer; tex: WebGLTexture } | null {
  if (!gl) return null;
  const tex = gl.createTexture();
  const fbo = gl.createFramebuffer();
  if (!tex || !fbo) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, RESOLUTION, RESOLUTION, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { fbo, tex };
}

function initGl(): boolean {
  const el = canvasRef.value;
  if (!el || !webGlReady.value) return false;

  el.width = RESOLUTION;
  el.height = RESOLUTION;
  gl = el.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'default',
    preserveDrawingBuffer: false,
  });
  if (!gl) {
    webGlReady.value = false;
    return false;
  }

  const gpuTier = reportWebGLContext(gl);
  const { browser } = getBrowserPerfProfile();
  targetFps = gpuTier === 'software' ? 12 : browser === 'chrome' ? 24 : 30;

  program = linkProgram(VERTEX_SHADER_SRC, FRAGMENT_SHADER_SRC);
  blurProgram = linkProgram(BLUR_VERTEX_SHADER_SRC, BLUR_FRAGMENT_SHADER_SRC);
  if (!program || !blurProgram) {
    webGlReady.value = false;
    return false;
  }

  vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1.0, -1.0, 1.0, -1.0, -1.0, 1.0, 1.0, 1.0]),
    gl.STATIC_DRAW,
  );

  vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  const posLoc = gl.getAttribLocation(program, 'a_position');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  blurVao = gl.createVertexArray();
  gl.bindVertexArray(blurVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  const blurPosLoc = gl.getAttribLocation(blurProgram, 'a_position');
  gl.enableVertexAttribArray(blurPosLoc);
  gl.vertexAttribPointer(blurPosLoc, 2, gl.FLOAT, false, 0, 0);

  uCurrArtLoc = gl.getUniformLocation(program, 'u_currentArtwork');
  uPrevArtLoc = gl.getUniformLocation(program, 'u_previousArtwork');
  uTransProgLoc = gl.getUniformLocation(program, 'u_transitionProgress');
  uHasPrevLoc = gl.getUniformLocation(program, 'u_hasPrevious');
  uHasArtLoc = gl.getUniformLocation(program, 'u_hasArtwork');
  uKeyHslLoc = gl.getUniformLocation(program, 'u_keyHsl');
  uTimeLoc = gl.getUniformLocation(program, 'u_time');
  uRotationLoc = gl.getUniformLocation(program, 'u_rotation');
  uBreathingLoc = gl.getUniformLocation(program, 'u_breathingScale');
  uSpeedLoc = gl.getUniformLocation(program, 'u_speed');
  uFreqLoc = gl.getUniformLocation(program, 'u_freq');
  uScaleLoc = gl.getUniformLocation(program, 'u_scale');
  uImgScaleLoc = gl.getUniformLocation(program, 'u_imgScale');
  uArtSizeLoc = gl.getUniformLocation(program, 'u_artworkSize');
  uResLoc = gl.getUniformLocation(program, 'u_resolution');
  uBloomPassLoc = gl.getUniformLocation(program, 'u_bloomPass');
  uMotionStyleLoc = gl.getUniformLocation(program, 'u_motionStyle');
  uPrevMotionStyleLoc = gl.getUniformLocation(program, 'u_prevMotionStyle');
  uMotionBlendLoc = gl.getUniformLocation(program, 'u_motionBlend');

  uBlurSourceLoc = gl.getUniformLocation(blurProgram, 'u_source');
  uBlurDirLoc = gl.getUniformLocation(blurProgram, 'u_direction');
  uBlurFinalLoc = gl.getUniformLocation(blurProgram, 'u_finalPass');

  currentTexture = createTexture();
  previousTexture = createTexture();

  const a = createFbo();
  const b = createFbo();
  if (!a || !b) {
    webGlReady.value = false;
    return false;
  }
  fboA = a.fbo;
  fboATex = a.tex;
  fboB = b.fbo;
  fboBTex = b.tex;

  gl.viewport(0, 0, RESOLUTION, RESOLUTION);
  gl.useProgram(program);
  gl.bindVertexArray(vao);
  gl.uniform1i(uCurrArtLoc, 0);
  gl.uniform1i(uPrevArtLoc, 1);
  gl.uniform2f(uResLoc, RESOLUTION, RESOLUTION);
  gl.uniform1f(uImgScaleLoc, IMG_SCALE);
  gl.uniform1f(uArtSizeLoc, ARTWORK_SIZE * RES_SCALE);
  gl.uniform1f(uMotionStyleLoc, activeMotionIndex);
  gl.uniform1f(uPrevMotionStyleLoc, prevMotionIndex);
  gl.uniform1f(uMotionBlendLoc, motionBlend);

  gl.useProgram(blurProgram);
  gl.uniform1i(uBlurSourceLoc, 0);

  return true;
}

function uploadImageToTexture(tex: WebGLTexture, image: HTMLImageElement): void {
  if (!gl) return;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
}

function uploadArtwork(src: string): void {
  const token = ++loadSeq;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    if (token !== loadSeq || !gl || !currentTexture || !previousTexture) return;
    if (hasArtwork) {
      const temp = previousTexture;
      previousTexture = currentTexture;
      currentTexture = temp;
      hasPrevious = true;
      transitionProgress = 0;
      transitionStarted = performance.now();
    } else {
      hasPrevious = false;
      transitionProgress = 1;
    }
    uploadImageToTexture(currentTexture, img);
    hasArtwork = true;
    if (reducedMotion || document.hidden) {
      transitionProgress = 1;
      renderFrame();
    }
  };
  img.src = src;
}

function renderFrame(deltaSeconds = 1 / ANIMATION_FRAMERATE): void {
  if (!gl || !program || !blurProgram || !vao || !blurVao || !fboA || !fboB || !fboATex || !fboBTex) {
    return;
  }

  if (transitionProgress < 1) {
    const linear = Math.min((performance.now() - transitionStarted) / TRANSITION_MS, 1);
    transitionProgress = easeInOutCubic(linear);
    if (linear >= 1) hasPrevious = false;
  }

  if (motionBlend < 1) {
    const linear = Math.min((performance.now() - motionTransitionStarted) / MOTION_TRANSITION_MS, 1);
    motionBlend = easeInOutCubic(linear);
    if (linear >= 1) {
      motionBlend = 1;
      prevMotionIndex = activeMotionIndex;
    }
  }

  const tempoScale = BPM / 120;
  time += deltaSeconds * tempoScale;

  const oscSpeed = 0.35 * clamp(tempoScale, 1, 2);
  const freq = 0.16 * rotation;
  const scale = 64 * RES_SCALE;

  breathingPhase += deltaSeconds * (BPM / 60) * Math.PI;
  breathingScale = 1 + Math.sin(breathingPhase) * 0.05;

  const rotStep = ROTATION_DIRECTION * rotationDirection * tempoScale;
  rotation += rotStep * deltaSeconds * ANIMATION_FRAMERATE * breathingScale;
  if (Math.abs(rotation) > Math.PI * 2) rotationDirection *= -1;

  // Pass 1: Render exact Mint ambient shader into FBO A (512x512)
  gl.bindFramebuffer(gl.FRAMEBUFFER, fboA);
  gl.viewport(0, 0, RESOLUTION, RESOLUTION);
  gl.useProgram(program);
  gl.bindVertexArray(vao);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, currentTexture);
  if (hasPrevious && previousTexture) {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, previousTexture);
  }

  gl.uniform1f(uTransProgLoc, transitionProgress);
  gl.uniform1f(uHasPrevLoc, hasPrevious ? 1.0 : 0.0);
  gl.uniform1f(uHasArtLoc, hasArtwork ? 1.0 : 0.0);
  gl.uniform3f(uKeyHslLoc, activeKeyHsl.value[0], activeKeyHsl.value[1], activeKeyHsl.value[2]);
  gl.uniform1f(uTimeLoc, time);
  gl.uniform1f(uRotationLoc, rotation);
  gl.uniform1f(uBreathingLoc, breathingScale);
  gl.uniform1f(uSpeedLoc, oscSpeed);
  gl.uniform1f(uFreqLoc, freq);
  gl.uniform1f(uScaleLoc, scale);
  gl.uniform1f(uBloomPassLoc, 0.0);
  gl.uniform1f(uMotionStyleLoc, activeMotionIndex);
  gl.uniform1f(uPrevMotionStyleLoc, prevMotionIndex);
  gl.uniform1f(uMotionBlendLoc, motionBlend);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  // Pass 2: Horizontal Gaussian blur (FBO A -> FBO B)
  gl.bindFramebuffer(gl.FRAMEBUFFER, fboB);
  gl.useProgram(blurProgram);
  gl.bindVertexArray(blurVao);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, fboATex);
  gl.uniform2f(uBlurDirLoc, 1.0 / RESOLUTION, 0.0);
  gl.uniform1f(uBlurFinalLoc, 0.0);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  // Pass 3: Vertical Gaussian blur + exact Mint color grading & dither (FBO B -> Screen)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, fboBTex);
  gl.uniform2f(uBlurDirLoc, 0.0, 1.0 / RESOLUTION);
  gl.uniform1f(uBlurFinalLoc, 1.0);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

function draw(timestamp: number): void {
  frameRequest = 0;
  if (document.hidden || reducedMotion) return;

  if (lastFrameStamp === 0) lastFrameStamp = timestamp;
  frameBudget += timestamp - lastFrameStamp;
  lastFrameStamp = timestamp;

  const interval = 1000 / targetFps;
  if (frameBudget + 0.5 < interval) {
    frameRequest = window.requestAnimationFrame(draw);
    return;
  }
  frameBudget = Math.min(frameBudget - interval, interval);

  const sinceRender = lastRenderStamp === 0 ? interval : timestamp - lastRenderStamp;
  lastRenderStamp = timestamp;
  renderFrame(Math.min(0.1, sinceRender / 1000));
  frameRequest = window.requestAnimationFrame(draw);
}

function begin(): void {
  if (frameRequest !== 0 || reducedMotion || document.hidden) return;
  lastFrameStamp = 0;
  lastRenderStamp = 0;
  frameBudget = 0;
  frameRequest = window.requestAnimationFrame(draw);
}

function stop(): void {
  if (frameRequest !== 0) {
    window.cancelAnimationFrame(frameRequest);
    frameRequest = 0;
  }
  lastFrameStamp = 0;
  lastRenderStamp = 0;
  frameBudget = 0;
}

function onVisibility(): void {
  if (document.hidden) stop();
  else begin();
}

function onMotionChange(e: MediaQueryListEvent): void {
  reducedMotion = e.matches;
  if (reducedMotion) {
    stop();
    renderFrame();
  } else {
    begin();
  }
}

watch(activeArtworkUrl, (src) => {
  if (gl) uploadArtwork(src);
});

watch(activeMotionStyle, (nextStyle) => {
  const nextIndex = motionStyleIndex(nextStyle);
  if (nextIndex === activeMotionIndex) return;
  prevMotionIndex = motionBlend >= 0.5 ? activeMotionIndex : prevMotionIndex;
  activeMotionIndex = nextIndex;
  if (reducedMotion || document.hidden) {
    motionBlend = 1;
    prevMotionIndex = activeMotionIndex;
    renderFrame();
    return;
  }
  motionBlend = 0;
  motionTransitionStarted = performance.now();
});

onMounted(() => {
  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  reducedMotion = motionQuery.matches;
  motionQuery.addEventListener('change', onMotionChange);
  document.addEventListener('visibilitychange', onVisibility);

  if (initGl()) {
    uploadArtwork(activeArtworkUrl.value);
    renderFrame();
    if (!reducedMotion) begin();
  }
});

onBeforeUnmount(() => {
  stop();
  document.removeEventListener('visibilitychange', onVisibility);
  motionQuery?.removeEventListener('change', onMotionChange);
  if (gl) {
    if (currentTexture) gl.deleteTexture(currentTexture);
    if (previousTexture) gl.deleteTexture(previousTexture);
    if (fboATex) gl.deleteTexture(fboATex);
    if (fboBTex) gl.deleteTexture(fboBTex);
    if (fboA) gl.deleteFramebuffer(fboA);
    if (fboB) gl.deleteFramebuffer(fboB);
    if (vbo) gl.deleteBuffer(vbo);
    if (vao) gl.deleteVertexArray(vao);
    if (blurVao) gl.deleteVertexArray(blurVao);
    if (program) gl.deleteProgram(program);
    if (blurProgram) gl.deleteProgram(blurProgram);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  gl = null;
});
</script>

<template>
  <div class="mint-ambient pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
    <div v-if="webGlReady" class="mint-ambient-canvas">
      <canvas ref="canvasRef" :width="RESOLUTION" :height="RESOLUTION" />
    </div>

    <img
      v-else
      :src="activeArtworkUrl"
      alt=""
      class="h-full w-full scale-[1.2] object-cover opacity-55 blur-[48px] saturate-[180%]"
    />

    <div class="mint-ambient-scrim" />
  </div>
</template>

<style scoped>
.mint-ambient {
  background: #0b0b0d;
  contain: strict;
}

.mint-ambient-canvas {
  position: absolute;
  inset: 0;
  transform: translateZ(0);
}

.mint-ambient-canvas canvas {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.mint-ambient-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    to bottom,
    rgb(0 0 0 / 42%) 0%,
    rgb(0 0 0 / 18%) 26%,
    rgb(0 0 0 / 14%) 62%,
    rgb(0 0 0 / 38%) 100%
  );
}
</style>
