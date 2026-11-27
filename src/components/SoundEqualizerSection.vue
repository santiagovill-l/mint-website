<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import {
  PhArrowCounterClockwise,
  PhArrowsClockwise,
  PhPause,
  PhPlay,
  PhSlidersHorizontal,
  PhSparkle,
  PhSpeakerHigh,
} from '@phosphor-icons/vue';

interface EqPreset {
  id: string;
  label: string;
  gains: number[];
}

type FilterEffectId = 'off' | 'slowed' | 'nightcore' | 'reverb' | 'lofi' | 'radio';

interface FilterEffect {
  id: FilterEffectId;
  label: string;
  rate: number;
  preservesPitch: boolean;
  reverbWet: number;
  lowpassHz: number;
  highpassHz: number;
}

const BANDS = ['32', '64', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'];
const BAND_FREQS = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

const PRESETS: EqPreset[] = [
  { id: 'flat', label: 'Flat', gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'warm', label: 'Warm', gains: [3.2, 2.8, 1.8, 0.8, 0, -0.4, -0.6, 0.4, 1.2, 1.6] },
  { id: 'vocal', label: 'Vocal', gains: [-1.4, -0.8, 0.4, 1.8, 3.2, 3.8, 2.6, 1.2, 0.2, -0.6] },
  { id: 'bass', label: 'Bass Boost', gains: [5.0, 4.4, 3.0, 1.2, 0, -0.4, 0, 0.6, 1.0, 0.8] },
  { id: 'latenight', label: 'Late Night', gains: [1.6, 1.2, 0.4, -0.8, -1.2, 0.6, 1.8, 2.2, 1.4, 0.6] },
];

const FILTERS: FilterEffect[] = [
  { id: 'off', label: 'Clean', rate: 1, preservesPitch: true, reverbWet: 0, lowpassHz: 22000, highpassHz: 20 },
  { id: 'slowed', label: 'Slowed + Reverb', rate: 0.84, preservesPitch: false, reverbWet: 0.48, lowpassHz: 14000, highpassHz: 20 },
  { id: 'nightcore', label: 'Nightcore', rate: 1.18, preservesPitch: false, reverbWet: 0.08, lowpassHz: 22000, highpassHz: 20 },
  { id: 'reverb', label: 'Hall Reverb', rate: 1, preservesPitch: true, reverbWet: 0.52, lowpassHz: 18000, highpassHz: 20 },
  { id: 'lofi', label: 'Lo-Fi Low-Pass', rate: 0.96, preservesPitch: false, reverbWet: 0.22, lowpassHz: 950, highpassHz: 60 },
  { id: 'radio', label: 'Radio High-Pass', rate: 1, preservesPitch: true, reverbWet: 0.08, lowpassHz: 4200, highpassHz: 440 },
];

const pillars = [
  {
    icon: PhSlidersHorizontal,
    title: 'Own Audio Engine',
    description: 'Dedicated Windows audio for clean sound and zero stutter.',
  },
  {
    icon: PhArrowsClockwise,
    title: 'Seamless AutoMix',
    description: 'Smooth transitions that blend tracks without dead air.',
  },
  {
    icon: PhSpeakerHigh,
    title: 'Direct Output',
    description: 'Pure, unaltered sound straight to your headphones or DAC.',
  },
];

const SVG_W = 900;
const SVG_H = 204;
const PAD_X = 36;
const PAD_TOP = 24;
const PAD_BOTTOM = 24;
const MAX_DB = 6;

const activePresetId = ref<string>('warm');
const activeFilterId = ref<FilterEffectId>('off');
const displayGains = ref<number[]>([...PRESETS[1]!.gains]);
const draggingIndex = ref<number | null>(null);
const svgRef = ref<SVGSVGElement | null>(null);
const audioRef = ref<HTMLAudioElement | null>(null);
const isPlayingPreview = ref(false);

let animRaf = 0;
let dragCleanup: (() => void) | null = null;

/* ---- Real Web Audio API DSP Graph (10-band Biquad EQ + Filters) ---- */
let audioCtx: AudioContext | null = null;
let eqNodes: BiquadFilterNode[] = [];
let lowpassNode: BiquadFilterNode | null = null;
let highpassNode: BiquadFilterNode | null = null;
let dryGain: GainNode | null = null;
let wetGain: GainNode | null = null;
let masterGain: GainNode | null = null;
let fadeOutTimer: number | null = null;

const TARGET_GAIN = 0.55;
const FADE_IN_SEC = 1.25;
const FADE_OUT_SEC = 0.35;

function buildImpulseResponse(ctx: AudioContext, seconds = 2.4, decay = 2.6): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  return buffer;
}

function ensureAudioGraph(): void {
  const el = audioRef.value;
  if (!el || audioCtx) return;

  const AudioContextCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextCtor) return;

  const ctx = new AudioContextCtor();
  const source = ctx.createMediaElementSource(el);

  let prev: AudioNode = source;
  eqNodes = BAND_FREQS.map((freq, idx) => {
    const node = ctx.createBiquadFilter();
    node.type = idx === 0 ? 'lowshelf' : idx === BAND_FREQS.length - 1 ? 'highshelf' : 'peaking';
    node.frequency.value = freq;
    node.Q.value = 1.25;
    node.gain.value = displayGains.value[idx] ?? 0;
    prev.connect(node);
    prev = node;
    return node;
  });

  highpassNode = ctx.createBiquadFilter();
  highpassNode.type = 'highpass';
  highpassNode.frequency.value = 20;
  prev.connect(highpassNode);

  lowpassNode = ctx.createBiquadFilter();
  lowpassNode.type = 'lowpass';
  lowpassNode.frequency.value = 22000;
  highpassNode.connect(lowpassNode);

  dryGain = ctx.createGain();
  wetGain = ctx.createGain();
  const convolver = ctx.createConvolver();
  convolver.buffer = buildImpulseResponse(ctx);

  masterGain = ctx.createGain();
  masterGain.gain.value = 0.0001;

  lowpassNode.connect(dryGain);
  lowpassNode.connect(convolver);
  convolver.connect(wetGain);
  dryGain.connect(masterGain);
  wetGain.connect(masterGain);
  masterGain.connect(ctx.destination);

  audioCtx = ctx;
  applyFilterToGraph();
}

function applyEqToGraph(): void {
  if (!audioCtx || eqNodes.length === 0) return;
  const now = audioCtx.currentTime;
  eqNodes.forEach((node, i) => {
    node.gain.setTargetAtTime(displayGains.value[i] ?? 0, now, 0.03);
  });
}

function applyFilterToGraph(): void {
  const filter = FILTERS.find((f) => f.id === activeFilterId.value) ?? FILTERS[0]!;
  const el = audioRef.value;
  if (el) {
    el.playbackRate = filter.rate;
    const media = el as HTMLAudioElement & { preservesPitch?: boolean; webkitPreservesPitch?: boolean };
    media.preservesPitch = filter.preservesPitch;
    media.webkitPreservesPitch = filter.preservesPitch;
  }
  if (!audioCtx || !lowpassNode || !highpassNode || !dryGain || !wetGain) return;
  const now = audioCtx.currentTime;
  lowpassNode.frequency.setTargetAtTime(filter.lowpassHz, now, 0.05);
  highpassNode.frequency.setTargetAtTime(filter.highpassHz, now, 0.05);
  dryGain.gain.setTargetAtTime(1 - filter.reverbWet * 0.35, now, 0.05);
  wetGain.gain.setTargetAtTime(filter.reverbWet, now, 0.05);
}

watch(displayGains, applyEqToGraph, { deep: true });
watch(activeFilterId, applyFilterToGraph);

async function togglePreview(): Promise<void> {
  const el = audioRef.value;
  if (!el) return;
  if (fadeOutTimer !== null) {
    window.clearTimeout(fadeOutTimer);
    fadeOutTimer = null;
  }
  ensureAudioGraph();
  if (audioCtx && audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }
  if (isPlayingPreview.value) {
    isPlayingPreview.value = false;
    if (audioCtx && masterGain) {
      const now = audioCtx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
      masterGain.gain.linearRampToValueAtTime(0.0001, now + FADE_OUT_SEC);
      fadeOutTimer = window.setTimeout(() => {
        el.pause();
        fadeOutTimer = null;
      }, FADE_OUT_SEC * 1000 + 30);
    } else {
      el.pause();
    }
  } else {
    try {
      applyEqToGraph();
      applyFilterToGraph();
      if (audioCtx && masterGain) {
        const now = audioCtx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(0.0001, now);
        masterGain.gain.linearRampToValueAtTime(TARGET_GAIN, now + FADE_IN_SEC);
      }
      await el.play();
      isPlayingPreview.value = true;
    } catch {
      isPlayingPreview.value = false;
    }
  }
}

function stopAnim(): void {
  if (animRaf !== 0) {
    window.cancelAnimationFrame(animRaf);
    animRaf = 0;
  }
}

function animateToGains(target: number[]): void {
  stopAnim();
  const start = [...displayGains.value];
  const startTime = performance.now();
  const duration = 340;

  const step = (now: number) => {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    displayGains.value = start.map((s, i) => Number((s + ((target[i] ?? 0) - s) * eased).toFixed(2)));
    if (t < 1) {
      animRaf = window.requestAnimationFrame(step);
    } else {
      animRaf = 0;
    }
  };
  animRaf = window.requestAnimationFrame(step);
}

function selectPreset(preset: EqPreset): void {
  activePresetId.value = preset.id;
  animateToGains(preset.gains);
}

function resetAll(): void {
  activeFilterId.value = 'off';
  selectPreset(PRESETS[0]!);
}

function gainToY(db: number): number {
  const innerH = SVG_H - PAD_TOP - PAD_BOTTOM;
  const clamped = Math.max(-MAX_DB, Math.min(MAX_DB, db));
  const norm = (MAX_DB - clamped) / (MAX_DB * 2);
  return PAD_TOP + norm * innerH;
}

function yToGain(y: number): number {
  const innerH = SVG_H - PAD_TOP - PAD_BOTTOM;
  const norm = Math.max(0, Math.min(1, (y - PAD_TOP) / innerH));
  const raw = MAX_DB - norm * (MAX_DB * 2);
  return Math.round(raw * 10) / 10;
}

const points = computed(() => {
  const stepX = (SVG_W - PAD_X * 2) / (BANDS.length - 1);
  return displayGains.value.map((db, i) => ({
    x: PAD_X + i * stepX,
    y: gainToY(db),
    db,
    label: BANDS[i]!,
  }));
});

const curvePath = computed(() => {
  const pts = points.value;
  if (pts.length === 0) return '';
  let d = `M ${pts[0]!.x.toFixed(1)} ${pts[0]!.y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[Math.min(pts.length - 1, i + 2)]!;

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.max(PAD_TOP - 8, Math.min(SVG_H - PAD_BOTTOM + 8, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.max(PAD_TOP - 8, Math.min(SVG_H - PAD_BOTTOM + 8, p2.y - (p3.y - p1.y) / 6));
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
});

const areaPath = computed(() => {
  const pts = points.value;
  if (pts.length === 0) return '';
  const baseY = SVG_H - PAD_BOTTOM;
  return `${curvePath.value} L ${pts[pts.length - 1]!.x.toFixed(1)} ${baseY} L ${pts[0]!.x.toFixed(1)} ${baseY} Z`;
});

const zeroLineY = computed(() => gainToY(0));

function updateBandFromPointer(index: number, clientY: number): void {
  const svg = svgRef.value;
  if (!svg) return;
  const rect = svg.getBoundingClientRect();
  const svgY = ((clientY - rect.top) / Math.max(1, rect.height)) * SVG_H;
  const next = [...displayGains.value];
  next[index] = yToGain(svgY);
  displayGains.value = next;
  activePresetId.value = 'custom';
}

function onBandPointerDown(index: number, event: PointerEvent): void {
  stopAnim();
  dragCleanup?.();
  draggingIndex.value = index;
  updateBandFromPointer(index, event.clientY);

  const onMove = (e: PointerEvent) => {
    if (draggingIndex.value === null) return;
    updateBandFromPointer(draggingIndex.value, e.clientY);
  };

  const cleanup = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    if (dragCleanup === cleanup) dragCleanup = null;
  };

  const onUp = () => {
    draggingIndex.value = null;
    cleanup();
  };

  dragCleanup = cleanup;
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
}

function formatDb(db: number): string {
  if (Math.abs(db) < 0.05) return '0.0 dB';
  return `${db > 0 ? '+' : ''}${db.toFixed(1)} dB`;
}

onBeforeUnmount(() => {
  stopAnim();
  dragCleanup?.();
  if (fadeOutTimer !== null) window.clearTimeout(fadeOutTimer);
  audioRef.value?.pause();
  void audioCtx?.close();
  audioCtx = null;
});
</script>

<template>
  <div>
    <!-- Lazy-loaded Mint onboarding instrumental for live Web Audio EQ & filter preview -->
    <audio ref="audioRef" src="/audio/startup.mp3" loop preload="none" />

    <div class="max-w-[600px]">
      <p class="font-mono text-xs text-accent-text">Sound &amp; Filters</p>
      <h2 class="hero-text-shadow mt-2 text-3xl font-semibold tracking-[-0.03em] text-fg sm:text-4xl">
        Shape the sound to your ears.
      </h2>
      <p class="mt-2.5 text-sm leading-relaxed text-muted sm:text-base">
        10-band EQ, live audio filters, and pure desktop audio.
      </p>
    </div>

    <!-- Interactive Clear Glass Equalizer + Live Audio Filters -->
    <div class="clear-glass-stage mt-8 overflow-hidden rounded-[28px] p-5 sm:p-7">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <!-- Live Instrumental Preview Trigger -->
        <button
          type="button"
          class="inline-flex h-9 items-center gap-2.5 rounded-full px-4 text-xs font-semibold transition-all"
          :class="
            isPlayingPreview
              ? 'bg-btn-primary-bg text-btn-primary-fg shadow-md'
              : 'clear-glass-pill text-fg hover:bg-white/15'
          "
          @click="togglePreview"
        >
          <PhPause v-if="isPlayingPreview" :size="13" weight="fill" />
          <PhPlay v-else :size="13" weight="fill" />
          <span>{{ isPlayingPreview ? 'Pause Preview' : 'Listen to Instrumental' }}</span>
          <span v-if="isPlayingPreview" class="flex items-end gap-[2px]" aria-hidden="true">
            <span class="eq-mini-bar" style="--d: 0ms" />
            <span class="eq-mini-bar" style="--d: 140ms" />
            <span class="eq-mini-bar" style="--d: 260ms" />
          </span>
        </button>

        <div class="flex flex-wrap items-center gap-2">
          <div class="clear-glass-inner inline-flex flex-wrap rounded-full p-1">
            <button
              v-for="preset in PRESETS"
              :key="preset.id"
              type="button"
              class="rounded-full px-3 py-1 text-xs font-medium transition-colors"
              :class="
                activePresetId === preset.id
                  ? 'bg-btn-primary-bg text-btn-primary-fg shadow-sm'
                  : 'text-muted hover:text-fg'
              "
              @click="selectPreset(preset)"
            >
              {{ preset.label }}
            </button>
          </div>

          <button
            type="button"
            class="clear-glass-inner inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted transition-colors hover:text-fg"
            aria-label="Reset equalizer and filters"
            @click="resetAll"
          >
            <PhArrowCounterClockwise :size="13" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <!-- Draggable 10-Band Equalizer Curve -->
      <div class="mt-5 select-none">
        <svg
          ref="svgRef"
          :viewBox="`0 0 ${SVG_W} ${SVG_H}`"
          class="h-[184px] w-full touch-none overflow-visible sm:h-[208px]"
          role="group"
          aria-label="Interactive 10-band equalizer"
        >
          <defs>
            <linearGradient id="mintEqFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.22" />
              <stop offset="100%" stop-color="#ffffff" stop-opacity="0.01" />
            </linearGradient>
          </defs>

          <line
            :x1="PAD_X"
            :x2="SVG_W - PAD_X"
            :y1="gainToY(6)"
            :y2="gainToY(6)"
            stroke="rgba(255,255,255,0.07)"
            stroke-dasharray="3 5"
          />
          <line
            :x1="PAD_X"
            :x2="SVG_W - PAD_X"
            :y1="zeroLineY"
            :y2="zeroLineY"
            stroke="rgba(255,255,255,0.16)"
          />
          <line
            :x1="PAD_X"
            :x2="SVG_W - PAD_X"
            :y1="gainToY(-6)"
            :y2="gainToY(-6)"
            stroke="rgba(255,255,255,0.07)"
            stroke-dasharray="3 5"
          />

          <path :d="areaPath" fill="url(#mintEqFill)" />
          <path
            :d="curvePath"
            fill="none"
            stroke="#ffffff"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />

          <g v-for="(pt, idx) in points" :key="pt.label">
            <line
              :x1="pt.x"
              :x2="pt.x"
              :y1="zeroLineY"
              :y2="pt.y"
              stroke="rgba(255,255,255,0.22)"
              stroke-width="1.5"
            />
            <circle
              :cx="pt.x"
              :cy="pt.y"
              r="18"
              fill="transparent"
              class="cursor-ns-resize"
              @pointerdown="onBandPointerDown(idx, $event)"
            />
            <circle
              :cx="pt.x"
              :cy="pt.y"
              :r="draggingIndex === idx ? 7.5 : 5.5"
              fill="#ffffff"
              stroke="rgba(17,17,20,0.65)"
              stroke-width="2"
              class="pointer-events-none transition-[r] duration-150"
            />
            <text
              v-if="draggingIndex === idx"
              :x="pt.x"
              :y="Math.max(14, pt.y - 14)"
              text-anchor="middle"
              fill="#ffffff"
              font-size="11"
              font-weight="600"
              class="pointer-events-none font-mono tabular-nums"
            >
              {{ formatDb(pt.db) }}
            </text>
          </g>
        </svg>

        <div class="mt-1 grid grid-cols-10 px-2 text-center font-mono text-[10.5px] tabular-nums text-subtle sm:px-5">
          <span v-for="band in BANDS" :key="band">{{ band }}</span>
        </div>
      </div>

      <!-- Real-Time Audio Filters Strip -->
      <div class="clear-divider mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <div class="flex items-center gap-2 text-xs font-medium text-muted">
          <PhSparkle :size="14" weight="duotone" class="text-fg" />
          <span>Audio Filters</span>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <button
            v-for="flt in FILTERS"
            :key="flt.id"
            type="button"
            class="rounded-full px-3 py-1 text-xs font-medium transition-colors"
            :class="
              activeFilterId === flt.id
                ? 'bg-btn-primary-bg text-btn-primary-fg shadow-sm'
                : 'clear-glass-inner text-muted hover:text-fg'
            "
            @click="activeFilterId = flt.id"
          >
            {{ flt.label }}
          </button>
        </div>
      </div>
    </div>

    <!-- Three Human-First Sound Pillars -->
    <div class="mt-5 grid gap-5 sm:grid-cols-3">
      <div
        v-for="item in pillars"
        :key="item.title"
        class="clear-glass rounded-[22px] p-6"
      >
        <div class="clear-glass-inner inline-flex h-10 w-10 items-center justify-center rounded-xl text-fg">
          <component :is="item.icon" :size="18" weight="duotone" />
        </div>
        <h3 class="mt-4 text-sm font-semibold tracking-[-0.015em] text-fg">
          {{ item.title }}
        </h3>
        <p class="mt-1.5 text-xs leading-relaxed text-muted">
          {{ item.description }}
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.eq-mini-bar {
  width: 2.5px;
  height: 11px;
  border-radius: 9999px;
  background: currentColor;
  transform-origin: bottom center;
  animation: eq-live 680ms ease-in-out var(--d, 0ms) infinite alternate;
}

@keyframes eq-live {
  0% {
    transform: scaleY(0.3);
  }
  100% {
    transform: scaleY(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .eq-mini-bar {
    animation: none;
  }
}
</style>
