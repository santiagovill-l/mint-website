<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { isWebGL2Available } from '@/utils/webgl';
import { getBrowserPerfProfile, setDetectedGpuTier } from '@/utils/perf';
import { useAmbientArt } from '@/composables/useAmbientArt';
import { AmbientWebGLRenderer } from '@/utils/ambientWebGLRenderer';
import type { WorkerInboundMessage, WorkerOutboundMessage } from '@/workers/ambientWebGL.worker';

/**
 * Multi-pass WebGL2 ambient shader for the Mint website:
 * - OffscreenCanvas + dedicated Web Worker (60fps off main thread) with main-thread fallback
 * - Continuous MIRRORED_REPEAT wrapping + full-bleed base layer
 * - 256x256 scene -> 128x128 2-pass separable Gaussian blur -> 512x512 C2 Cubic B-Spline upscale
 * - Post-blur counter-rotating bloom + RGBA16F intermediate FBOs (RGBA8 fallback)
 * - Animated triangular IGN dither + BPM-synced motion
 */
const RESOLUTION = 512;

const { activeArtworkUrl, activeKeyHsl, activeMotionStyle, activeBpm } = useAmbientArt();

const canvasRef = ref<HTMLCanvasElement | null>(null);
const canvasKey = ref(0);
const webGlReady = ref(isWebGL2Available());

let worker: Worker | null = null;
let mainRenderer: AmbientWebGLRenderer | null = null;
let reducedMotion = false;
let motionQuery: MediaQueryList | null = null;
let loadSeq = 0;
let disposed = false;

function resolveArtworkUrl(src: string): string {
  if (!src || typeof window === 'undefined') return src;
  try {
    return new URL(src, window.location.href).href;
  } catch {
    return src;
  }
}

function supportsOffscreenWorker(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof Worker !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    typeof HTMLCanvasElement.prototype.transferControlToOffscreen === 'function'
  );
}

function postToWorker(msg: WorkerInboundMessage, transfer?: Transferable[]): void {
  if (!worker) return;
  if (transfer && transfer.length > 0) {
    worker.postMessage(msg, transfer);
  } else {
    worker.postMessage(msg);
  }
}

function loadArtworkOnMainThread(src: string): void {
  if (!mainRenderer) return;
  const seq = ++loadSeq;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    if (seq !== loadSeq || disposed || !mainRenderer) return;
    mainRenderer.setArtworkBitmap(img);
  };
  img.src = src;
}

function teardownWorker(): void {
  if (!worker) return;
  try {
    worker.postMessage({ type: 'destroy' } satisfies WorkerInboundMessage);
  } catch {
    // Ignore post errors during teardown
  }
  worker.terminate();
  worker = null;
}

function teardownMainRenderer(): void {
  if (mainRenderer) {
    mainRenderer.dispose();
    mainRenderer = null;
  }
}

function initMainThreadFallback(): void {
  if (disposed || !webGlReady.value) return;
  teardownMainRenderer();

  const el = canvasRef.value;
  if (!el) return;

  const renderer = new AmbientWebGLRenderer(el);
  const res = renderer.init();
  if (!res.ok) {
    renderer.dispose(false);
    webGlReady.value = false;
    return;
  }

  mainRenderer = renderer;
  setDetectedGpuTier(res.gpuTier);

  const { browser } = getBrowserPerfProfile();
  const fps = res.gpuTier === 'software' ? 15 : browser === 'chrome' ? 40 : 60;
  renderer.setTargetFps(fps);
  renderer.setKeyHsl(activeKeyHsl.value);
  renderer.setBpm(activeBpm.value);
  renderer.setMotionStyle(activeMotionStyle.value, true);
  renderer.setReducedMotion(reducedMotion);
  renderer.setPaused(document.hidden);
  renderer.start();

  loadArtworkOnMainThread(activeArtworkUrl.value);
}

async function fallbackToMainThread(): Promise<void> {
  teardownWorker();
  if (disposed || !webGlReady.value) return;
  // Re-mount a fresh <canvas> because transferControlToOffscreen detaches the original element
  canvasKey.value += 1;
  await nextTick();
  initMainThreadFallback();
}

function initWorkerRenderer(): boolean {
  const el = canvasRef.value;
  if (!el || !supportsOffscreenWorker()) return false;

  let offscreen: OffscreenCanvas;
  try {
    offscreen = el.transferControlToOffscreen();
  } catch {
    return false;
  }

  let nextWorker: Worker;
  try {
    nextWorker = new Worker(new URL('@/workers/ambientWebGL.worker.ts', import.meta.url), {
      type: 'module',
    });
  } catch {
    return false;
  }

  worker = nextWorker;

  nextWorker.addEventListener('message', (event: MessageEvent<WorkerOutboundMessage>) => {
    if (disposed || worker !== nextWorker) return;
    const msg = event.data;
    if (msg.type === 'ready') {
      setDetectedGpuTier(msg.gpuTier);
      if (document.hidden) {
        postToWorker({ type: 'paused', paused: true });
      }
    } else if (msg.type === 'fallback') {
      void fallbackToMainThread();
    }
  });

  nextWorker.addEventListener('error', () => {
    if (disposed || worker !== nextWorker) return;
    void fallbackToMainThread();
  });

  postToWorker(
    {
      type: 'init',
      canvas: offscreen,
      artworkUrl: resolveArtworkUrl(activeArtworkUrl.value),
      keyHsl: [activeKeyHsl.value[0], activeKeyHsl.value[1], activeKeyHsl.value[2]],
      motionStyle: activeMotionStyle.value,
      bpm: activeBpm.value,
      reducedMotion,
      targetFps: 60,
    },
    [offscreen],
  );

  return true;
}

function onVisibility(): void {
  const hidden = document.hidden;
  if (worker) {
    postToWorker({ type: 'paused', paused: hidden });
  } else if (mainRenderer) {
    mainRenderer.setPaused(hidden);
  }
}

function onMotionChange(e: MediaQueryListEvent): void {
  reducedMotion = e.matches;
  if (worker) {
    postToWorker({ type: 'reducedMotion', reduced: reducedMotion });
  } else if (mainRenderer) {
    mainRenderer.setReducedMotion(reducedMotion);
  }
}

watch(activeArtworkUrl, (src) => {
  if (worker) {
    postToWorker({ type: 'artwork', url: resolveArtworkUrl(src) });
  } else if (mainRenderer) {
    loadArtworkOnMainThread(src);
  }
});

watch(activeKeyHsl, (hsl) => {
  if (worker) {
    postToWorker({ type: 'keyHsl', hsl: [hsl[0], hsl[1], hsl[2]] });
  } else if (mainRenderer) {
    mainRenderer.setKeyHsl(hsl);
  }
});

watch(activeBpm, (bpm) => {
  if (worker) {
    postToWorker({ type: 'bpm', bpm });
  } else if (mainRenderer) {
    mainRenderer.setBpm(bpm);
  }
});

watch(activeMotionStyle, (style) => {
  if (worker) {
    postToWorker({ type: 'motionStyle', style });
  } else if (mainRenderer) {
    mainRenderer.setMotionStyle(style);
  }
});

onMounted(() => {
  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  reducedMotion = motionQuery.matches;
  motionQuery.addEventListener('change', onMotionChange);
  document.addEventListener('visibilitychange', onVisibility);

  if (!webGlReady.value) return;

  if (!initWorkerRenderer()) {
    initMainThreadFallback();
  }
});

onBeforeUnmount(() => {
  disposed = true;
  loadSeq += 1;
  document.removeEventListener('visibilitychange', onVisibility);
  motionQuery?.removeEventListener('change', onMotionChange);
  motionQuery = null;
  teardownWorker();
  teardownMainRenderer();
});
</script>

<template>
  <div class="mint-ambient pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
    <div v-if="webGlReady" class="mint-ambient-canvas">
      <canvas :key="canvasKey" ref="canvasRef" :width="RESOLUTION" :height="RESOLUTION" />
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
