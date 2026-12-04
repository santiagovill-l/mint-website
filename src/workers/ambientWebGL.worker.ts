import type { WebGLMotionStyle } from '@/composables/useAmbientArt';
import { AmbientWebGLRenderer, type AmbientGpuTier } from '@/utils/ambientWebGLRenderer';

export type WorkerInboundMessage =
  | {
      type: 'init';
      canvas: OffscreenCanvas;
      artworkUrl: string;
      keyHsl: [number, number, number];
      motionStyle: WebGLMotionStyle;
      bpm: number;
      reducedMotion: boolean;
      targetFps: number;
    }
  | { type: 'artwork'; url: string }
  | { type: 'keyHsl'; hsl: [number, number, number] }
  | { type: 'motionStyle'; style: WebGLMotionStyle }
  | { type: 'bpm'; bpm: number }
  | { type: 'reducedMotion'; reduced: boolean }
  | { type: 'paused'; paused: boolean }
  | { type: 'pulse' }
  | { type: 'destroy' };

export type WorkerOutboundMessage =
  | { type: 'ready'; gpuTier: AmbientGpuTier; floatFbo: boolean }
  | { type: 'fallback' };

interface WorkerScopeLike {
  postMessage(message: WorkerOutboundMessage): void;
  addEventListener(
    type: 'message',
    listener: (event: MessageEvent<WorkerInboundMessage>) => void,
  ): void;
  close(): void;
}

const workerScope = globalThis as unknown as WorkerScopeLike;

let renderer: AmbientWebGLRenderer | null = null;
let loadSeq = 0;

async function loadArtworkInWorker(url: string): Promise<void> {
  const seq = ++loadSeq;
  if (!url || !renderer) return;

  let bitmap: ImageBitmap | null = null;
  try {
    const response = await fetch(url);
    if (!response.ok) return;
    const blob = await response.blob();
    bitmap = await createImageBitmap(blob, {
      resizeWidth: 512,
      resizeHeight: 512,
      resizeQuality: 'high',
    });
    if (seq !== loadSeq || !renderer) return;
    renderer.setArtworkBitmap(bitmap);
  } catch {
    // Ignore transient artwork fetch/decode errors
  } finally {
    bitmap?.close();
  }
}

workerScope.addEventListener('message', (event: MessageEvent<WorkerInboundMessage>) => {
  const msg = event.data;

  switch (msg.type) {
    case 'init': {
      renderer?.dispose();
      renderer = new AmbientWebGLRenderer(msg.canvas);
      const initResult = renderer.init();
      if (!initResult.ok) {
        renderer.dispose(false);
        renderer = null;
        workerScope.postMessage({ type: 'fallback' });
        return;
      }

      renderer.setKeyHsl(msg.keyHsl);
      renderer.setBpm(msg.bpm);
      renderer.setMotionStyle(msg.motionStyle, true);
      renderer.setReducedMotion(msg.reducedMotion);
      renderer.setTargetFps(initResult.gpuTier === 'software' ? 15 : msg.targetFps);
      renderer.start();

      workerScope.postMessage({
        type: 'ready',
        gpuTier: initResult.gpuTier,
        floatFbo: initResult.floatFbo,
      });

      if (msg.artworkUrl) {
        void loadArtworkInWorker(msg.artworkUrl);
      }
      break;
    }

    case 'artwork':
      void loadArtworkInWorker(msg.url);
      break;

    case 'keyHsl':
      renderer?.setKeyHsl(msg.hsl);
      break;

    case 'motionStyle':
      renderer?.setMotionStyle(msg.style);
      break;

    case 'bpm':
      renderer?.setBpm(msg.bpm);
      break;

    case 'reducedMotion':
      renderer?.setReducedMotion(msg.reduced);
      break;

    case 'paused':
      renderer?.setPaused(msg.paused);
      break;

    case 'pulse':
      renderer?.pulse();
      break;

    case 'destroy':
      loadSeq += 1;
      renderer?.dispose();
      renderer = null;
      workerScope.close();
      break;
  }
});
