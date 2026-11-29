<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { PhMusicNotes } from '@phosphor-icons/vue';
import GlassSelect from '@/components/GlassSelect.vue';
import { useAmbientArt } from '@/composables/useAmbientArt';
import { useSyncedLyrics, type TimedLyric } from '@/composables/useSyncedLyrics';
import {
  WebsiteLyricEngine,
  type LyricsAnimationStyle,
  type WebsiteLyricBreak,
  type WebsiteLyricLine,
  type WebsiteLyricToken,
  type WebsiteLyricWord,
} from '@/utils/lyricMotionEngine';

type LyricsSourceId =
  | 'lyricsplus'
  | 'betterlyrics'
  | 'lrcmux'
  | 'karalyr'
  | 'liriqo'
  | 'lyrica'
  | 'auto';
type LyricsTimingMode = 'character' | 'syllable' | 'line';
type LyricsSize = 'small' | 'medium' | 'large';
type LyricsSurface = 'compact' | 'immersive';

const {
  activeTrack,
  positionMs,
  isPlaying,
  seekTo,
  acquirePlaybackClock,
  releasePlaybackClock,
} = useAmbientArt();
const { lines: rawLrc, status: lyricsStatus } = useSyncedLyrics(activeTrack);

const lyricsSource = ref<LyricsSourceId>('lyricsplus');
const animationStyle = ref<LyricsAnimationStyle>('fluid');
const timingMode = ref<LyricsTimingMode>('character');
const lyricsSize = ref<LyricsSize>('medium');
const surfaceMode = ref<LyricsSurface>('immersive');
const hideCompleted = ref(false);

const sourceLabels: { id: LyricsSourceId; label: string; hint: string }[] = [
  { id: 'lyricsplus', label: 'LyricsPlus', hint: 'Syllable' },
  { id: 'betterlyrics', label: 'Better Lyrics', hint: 'Word' },
  { id: 'lrcmux', label: 'LrcMux', hint: 'Synced' },
  { id: 'karalyr', label: 'Karalyr', hint: 'Syllable' },
  { id: 'liriqo', label: 'LiriQo', hint: 'Line' },
  { id: 'lyrica', label: 'Lyrica', hint: 'Synced' },
  { id: 'auto', label: 'Auto', hint: 'Fallback chain' },
];

const styleOptions: { id: LyricsAnimationStyle; label: string; hint: string }[] = [
  { id: 'fluid', label: 'Fluid Sweep', hint: 'Soft mask + glow' },
  { id: 'stage', label: 'Stage & Harmony', hint: 'Duet + interlude' },
  { id: 'arc3d', label: '3D Arc', hint: 'Perspective curve' },
  { id: 'line', label: 'Line Focus', hint: 'Spring + blur' },
  { id: 'classic', label: 'Classic Karaoke', hint: 'Character flow' },
  { id: 'desktop', label: 'Desktop Minimal', hint: 'Clean opacity' },
  { id: 'reduced', label: 'Reduced Motion', hint: 'Accessible sweep' },
];

const timingOptions: { id: LyricsTimingMode; label: string }[] = [
  { id: 'character', label: 'Character' },
  { id: 'syllable', label: 'Syllable' },
  { id: 'line', label: 'Line' },
];

const sizeOptions: { id: LyricsSize; label: string; compactPx: string; immersivePx: string }[] = [
  { id: 'small', label: 'Small', compactPx: '16px', immersivePx: '19px' },
  { id: 'medium', label: 'Medium', compactPx: '20px', immersivePx: '24px' },
  { id: 'large', label: 'Large', compactPx: '26px', immersivePx: '30px' },
];

/** Splits a word into phonetic-like chunks for character/syllable karaoke interpolation. */
function splitSyllables(word: string): string[] {
  if (word.length <= 4) return [word];
  const matches = word.match(/[^aeiouyAEIOUY]*[aeiouyAEIOUY]+(?:[^aeiouyAEIOUY](?![aeiouyAEIOUY]))?/g);
  if (!matches || matches.join('') !== word) {
    const mid = Math.ceil(word.length / 2);
    return [word.slice(0, mid), word.slice(mid)];
  }
  return matches;
}

function buildDemoLines(timed: TimedLyric[], durationMs: number): {
  lines: WebsiteLyricLine[];
  breaks: WebsiteLyricBreak[];
} {
  const sung = timed.filter((entry) => entry.text.trim().length > 0);
  const breaks: WebsiteLyricBreak[] = [];
  const lines: WebsiteLyricLine[] = sung.map((entry, idx) => {
    const nextStart = idx < sung.length - 1 ? sung[idx + 1]!.startMs : durationMs;
    const rawGap = Math.max(400, nextStart - entry.startMs);
    const activeSpan = rawGap > 7000 ? Math.min(4800, rawGap - 2600) : Math.min(rawGap, 6500);
    const endMs = entry.startMs + activeSpan;

    if (rawGap > 7000 && idx < sung.length - 1) {
      breaks.push({
        afterIndex: idx,
        startMs: endMs + 250,
        endMs: nextStart - 150,
      });
    }

    const rawWords = entry.text.split(/\s+/).filter(Boolean);
    const wordParts = rawWords.map((w) => splitSyllables(w));
    const totalChars = Math.max(1, wordParts.flat().reduce((acc, p) => acc + p.length, 0));
    let cursor = entry.startMs;

    const words: WebsiteLyricWord[] = wordParts.map((parts, wIdx) => {
      const tokens: WebsiteLyricToken[] = parts.map((part) => {
        const partSpan = Math.round((part.length / totalChars) * activeSpan);
        const tStart = cursor;
        const tEnd = Math.min(endMs, cursor + Math.max(40, partSpan));
        cursor = tEnd;
        return { text: part, startMs: tStart, endMs: tEnd };
      });
      return {
        tokens,
        separator: wIdx < wordParts.length - 1 ? ' ' : '',
      };
    });

    const lastWord = words[words.length - 1];
    const lastToken = lastWord?.tokens[lastWord.tokens.length - 1];
    if (lastToken) lastToken.endMs = endMs;

    return {
      index: idx,
      startMs: entry.startMs,
      endMs,
      text: entry.text,
      words,
    };
  });

  return { lines, breaks };
}

const built = computed(() => buildDemoLines(rawLrc.value, activeTrack.value.durationMs));
const lines = computed(() => built.value.lines);
const breaks = computed(() => built.value.breaks);

const fontSizePx = computed(() => {
  const opt = sizeOptions.find((s) => s.id === lyricsSize.value) ?? sizeOptions[1]!;
  return surfaceMode.value === 'immersive' ? opt.immersivePx : opt.compactPx;
});

const providerDisplayName = computed(
  () => sourceLabels.find((s) => s.id === lyricsSource.value)?.label ?? 'LyricsPlus',
);

const activeStyleLabel = computed(
  () => styleOptions.find((s) => s.id === animationStyle.value)?.label ?? 'Fluid Sweep',
);

const following = ref(true);
const motionHostRef = ref<HTMLElement | null>(null);
const rootRef = ref<HTMLElement | null>(null);

let engine: WebsiteLyricEngine | null = null;
let rafId = 0;
let lastTs = 0;
let reducedMotion = false;
let motionQuery: MediaQueryList | null = null;

function disposeEngine(): void {
  if (rafId !== 0) {
    window.cancelAnimationFrame(rafId);
    rafId = 0;
  }
  lastTs = 0;
  if (engine) {
    engine.dispose();
    engine = null;
  }
}

function mountEngine(): void {
  disposeEngine();
  const host = motionHostRef.value;
  if (!host || lines.value.length === 0) return;

  engine = new WebsiteLyricEngine({
    style: reducedMotion ? 'reduced' : animationStyle.value,
    timingMode: timingMode.value,
    alignPosition: surfaceMode.value === 'immersive' ? 0.44 : 0.34,
    hideCompleted: hideCompleted.value,
    reducedMotion,
    onSeek: (ms) => {
      seekTo(ms);
      following.value = true;
    },
    onUserScrollChange: (scrolling) => {
      following.value = !scrolling;
    },
  });

  host.appendChild(engine.element);
  const credit = `Lyrics provided by ${providerDisplayName.value}${
    lyricsSource.value === 'auto' ? ' · ID3v2 SYLT → Apple Music → LRCLIB' : ''
  }`;
  engine.setTranscript(lines.value, breaks.value, credit);
  engine.syncTime(positionMs.value, isPlaying.value, true);
  engine.update(0.016);
  rafId = window.requestAnimationFrame(tick);
}

function tick(now: number): void {
  rafId = 0;
  if (!engine) return;
  const dt = lastTs ? Math.min(0.05, (now - lastTs) / 1000) : 0.016;
  lastTs = now;
  engine.syncTime(positionMs.value, isPlaying.value, false);
  engine.update(dt);
  rafId = window.requestAnimationFrame(tick);
}

function resumeFollowing(): void {
  following.value = true;
  engine?.resumeFollowing();
}

watch(hideCompleted, (hide) => {
  engine?.setHideCompleted(hide);
});

watch(
  [lines, animationStyle, timingMode, surfaceMode, lyricsSource],
  () => {
    void nextTick(mountEngine);
  },
);

watch(isPlaying, (playing) => {
  engine?.syncTime(positionMs.value, playing, true);
});

function onMotionChange(ev: MediaQueryListEvent): void {
  reducedMotion = ev.matches;
  void nextTick(mountEngine);
}

onMounted(() => {
  acquirePlaybackClock();
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion = motionQuery.matches;
    motionQuery.addEventListener('change', onMotionChange);
  }
  void nextTick(mountEngine);
});

onBeforeUnmount(() => {
  releasePlaybackClock();
  motionQuery?.removeEventListener('change', onMotionChange);
  motionQuery = null;
  disposeEngine();
});
</script>

<template>
  <div ref="rootRef" class="grid gap-6 lg:grid-cols-12 lg:items-stretch">
    <!-- Left: Authentic Mint LyricsPanel powered by the compositor motion engine -->
    <div class="relative h-[480px] lg:col-span-7 lg:h-auto">
      <div
        class="clear-glass absolute inset-0 flex flex-col overflow-hidden rounded-[24px] text-white"
        :class="surfaceMode === 'immersive' ? 'lyrics--immersive' : 'lyrics--compact'"
      >
        <img
          v-if="surfaceMode === 'immersive'"
          :src="activeTrack.artworkUrl"
          alt=""
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 h-full w-full scale-115 object-cover opacity-35 blur-2xl transition-opacity duration-300"
        />

        <!-- Header matching LyricsPanel.vue -->
        <div class="relative z-10 flex items-center justify-between border-b clear-divider px-5 py-3.5">
          <div class="flex min-w-0 items-center gap-3">
            <img
              :src="activeTrack.artworkUrl"
              :alt="`${activeTrack.album} album artwork`"
              width="36"
              height="36"
              class="h-9 w-9 shrink-0 rounded-lg object-cover shadow-md"
            />
            <div class="min-w-0">
              <p class="truncate text-[13.5px] font-bold tracking-[-0.02em] text-white">
                {{ activeTrack.title }}
              </p>
              <p class="truncate text-[11.5px] text-white/60">
                {{ activeTrack.artist }} · {{ activeTrack.album }}
              </p>
            </div>
          </div>
          <span class="rounded-full border border-white/12 bg-white/8 px-2.5 py-0.5 font-mono text-[10px] text-white/75">
            {{ activeStyleLabel }}
          </span>
        </div>

        <!-- Compositor Motion Body -->
        <div
          class="lyrics-surface relative z-10 flex-1 overflow-hidden"
          :style="{ '--lyric-size': fontSizePx }"
        >
          <div
            v-if="lyricsStatus === 'loading'"
            class="flex h-full items-center justify-center text-white/65"
          >
            <PhMusicNotes :size="28" weight="duotone" class="animate-pulse" />
          </div>

          <div
            v-else-if="lines.length === 0"
            class="flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-white/60"
          >
            <PhMusicNotes :size="24" />
            <p>Unable to reach LRCLIB right now.</p>
          </div>

          <div
            v-else
            ref="motionHostRef"
            class="h-full w-full"
            aria-live="off"
          />
        </div>

        <button
          v-if="!following"
          type="button"
          class="clear-glass-pill absolute bottom-5 left-1/2 z-20 -translate-x-1/2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white"
          @click="resumeFollowing"
        >
          Follow lyrics
        </button>
      </div>
    </div>

    <!-- Right: Real Mint Settings → Lyrics Controls -->
    <div class="clear-glass flex flex-col justify-between rounded-[24px] p-5 sm:p-6 lg:col-span-5">
      <div>
        <p class="font-mono text-[11px] text-muted">Settings → Lyrics</p>
        <h3 class="mt-1 text-lg font-semibold tracking-[-0.02em] text-fg">
          Customize live.
        </h3>

        <div class="mt-4 space-y-3.5">
          <div class="clear-glass-inner rounded-2xl p-3.5">
            <div class="mb-2 flex items-center justify-between text-xs font-semibold text-fg">
              <span>Animation style</span>
              <span class="font-mono text-[10px] font-normal text-subtle">{{ activeStyleLabel }}</span>
            </div>
            <GlassSelect
              v-model="animationStyle"
              :options="styleOptions"
              label="Lyrics animation style"
            />
          </div>

          <div class="clear-glass-inner rounded-2xl p-3.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-fg">Karaoke timing</span>
              <span class="font-mono text-[10px] text-subtle">{{ timingMode }}</span>
            </div>
            <div class="mt-2.5 grid grid-cols-3 gap-1.5">
              <button
                v-for="opt in timingOptions"
                :key="opt.id"
                type="button"
                class="rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors"
                :class="
                  timingMode === opt.id
                    ? 'bg-btn-primary-bg text-btn-primary-fg'
                    : 'clear-glass-inner text-muted hover:text-fg'
                "
                @click="timingMode = opt.id"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>

          <div class="clear-glass-inner rounded-2xl p-3.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-fg">Lyrics size</span>
              <span class="font-mono text-[10px] text-subtle">{{ fontSizePx }}</span>
            </div>
            <div class="mt-2.5 grid grid-cols-3 gap-1.5">
              <button
                v-for="opt in sizeOptions"
                :key="opt.id"
                type="button"
                class="rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors"
                :class="
                  lyricsSize === opt.id
                    ? 'bg-btn-primary-bg text-btn-primary-fg'
                    : 'clear-glass-inner text-muted hover:text-fg'
                "
                @click="lyricsSize = opt.id"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>

          <div class="clear-glass-inner rounded-2xl p-3.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-fg">Presentation surface</span>
              <span class="font-mono text-[10px] text-subtle">{{ surfaceMode }}</span>
            </div>
            <div class="mt-2.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                class="rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors"
                :class="
                  surfaceMode === 'compact'
                    ? 'bg-btn-primary-bg text-btn-primary-fg'
                    : 'clear-glass-inner text-muted hover:text-fg'
                "
                @click="surfaceMode = 'compact'"
              >
                Compact
              </button>
              <button
                type="button"
                class="rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors"
                :class="
                  surfaceMode === 'immersive'
                    ? 'bg-btn-primary-bg text-btn-primary-fg'
                    : 'clear-glass-inner text-muted hover:text-fg'
                "
                @click="surfaceMode = 'immersive'"
              >
                Immersive
              </button>
            </div>
          </div>

          <div class="clear-glass-inner flex items-center justify-between gap-3 rounded-2xl p-3.5">
            <div class="min-w-0">
              <p class="text-xs font-semibold text-fg">Hide completed lines</p>
              <p class="text-[11px] text-subtle">Fade out already-sung lines (off by default)</p>
            </div>
            <button
              type="button"
              role="switch"
              :aria-checked="hideCompleted"
              class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-white/15 transition-colors"
              :class="hideCompleted ? 'bg-btn-primary-bg' : 'bg-white/12'"
              @click="hideCompleted = !hideCompleted"
            >
              <span
                class="inline-block h-4 w-4 rounded-full bg-white shadow transition-transform"
                :class="hideCompleted ? 'translate-x-5' : 'translate-x-1'"
              />
            </button>
          </div>

          <div class="clear-glass-inner rounded-2xl p-3.5">
            <div class="mb-2 flex items-center justify-between text-xs font-semibold text-fg">
              <span>Preferred lyrics source</span>
              <span class="font-mono text-[10px] font-normal text-subtle">{{ providerDisplayName }}</span>
            </div>
            <GlassSelect
              v-model="lyricsSource"
              :options="sourceLabels"
              label="Preferred lyrics source"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.lyrics-surface {
  font-family: var(--font-lyrics);
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 10%, #000 84%, transparent 100%);
  mask-image: linear-gradient(to bottom, transparent 0%, #000 10%, #000 84%, transparent 100%);
}

.lyrics-surface :deep(.ml-root) {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  overscroll-behavior: contain;
  contain: layout paint;
  font-size: var(--lyric-size, 24px);
  color: #ffffff;
  -webkit-font-smoothing: antialiased;
}

.lyrics-surface :deep(.ml-scroll) {
  position: absolute;
  inset: 0;
}

.lyrics-surface :deep(.ml-line) {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  box-sizing: border-box;
  padding: 0.26em 24px;
  transform-origin: 24px center;
  backface-visibility: hidden;
  cursor: pointer;
}

.lyrics-surface :deep(.ml-line.ml-line--duet) {
  text-align: right;
  transform-origin: calc(100% - 24px) center;
}

.lyrics-surface :deep(.ml-line.ml-line--duet .ml-body) {
  margin-left: auto;
}

.lyrics-surface :deep(.ml-line.ml-live) {
  will-change: transform, opacity;
}

.lyrics-surface :deep(.ml-body) {
  width: fit-content;
  max-width: 100%;
  transition: transform 0.18s ease;
}

.lyrics-surface :deep(.ml-line:active:not(.ml-line--credit) .ml-body) {
  transform: scale(0.97);
  transition-duration: 0.08s;
}

.lyrics-surface :deep(.ml-root:hover .ml-body) {
  filter: none !important;
}

.lyrics-surface :deep(.ml-line:hover:not(.ml-line--credit)) {
  opacity: 1 !important;
}

.lyrics-surface :deep(.ml-line:hover .ml-word),
.lyrics-surface :deep(.ml-line:hover .ml-syllable) {
  --ml-bright: 1 !important;
  --ml-dark: 0.85 !important;
}

.lyrics-surface :deep(.ml-main) {
  font-weight: 750;
  line-height: 1.26;
  letter-spacing: -0.02em;
  color: currentColor;
  white-space: pre-wrap;
  overflow-wrap: break-word;
}

.lyrics--compact .lyrics-surface :deep(.ml-main) {
  font-weight: 600;
  letter-spacing: -0.012em;
}

.lyrics-surface :deep(.ml-word-group) {
  display: inline-block;
  white-space: pre-wrap;
}

.lyrics-surface :deep(.ml-word),
.lyrics-surface :deep(.ml-syllable) {
  display: inline-block;
  white-space: pre-wrap;
  -webkit-mask-image: linear-gradient(rgba(0, 0, 0, var(--ml-dark, 0.42)), rgba(0, 0, 0, var(--ml-dark, 0.42)));
  mask-image: linear-gradient(rgba(0, 0, 0, var(--ml-dark, 0.42)), rgba(0, 0, 0, var(--ml-dark, 0.42)));
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  mask-mode: alpha;
  -webkit-mask-position: 100% 50%;
  mask-position: 100% 50%;
}

.lyrics-surface :deep(.ml-line--timed .ml-word),
.lyrics-surface :deep(.ml-line--timed .ml-syllable),
.lyrics-surface :deep(.ml-line--classic .ml-word) {
  -webkit-mask-image: none;
  mask-image: none;
}

.lyrics-surface :deep(.ml-cold-sung .ml-word),
.lyrics-surface :deep(.ml-cold-sung .ml-syllable) {
  -webkit-mask-image: linear-gradient(rgba(0, 0, 0, var(--ml-bright, 1)), rgba(0, 0, 0, var(--ml-bright, 1)));
  mask-image: linear-gradient(rgba(0, 0, 0, var(--ml-bright, 1)), rgba(0, 0, 0, var(--ml-bright, 1)));
}

.lyrics-surface :deep(.ml-word--emphasize) {
  padding: 0.35em 0.45em;
  margin: -0.35em -0.45em;
}

.lyrics-surface :deep(.ml-char) {
  display: inline-block;
  padding: 0;
  margin: 0;
  -webkit-font-smoothing: antialiased;
}

.lyrics-surface :deep(.ml-char--classic) {
  padding: 0;
  margin: 0;
  background-image: linear-gradient(to right, currentColor, currentColor 10%, currentColor 80%, transparent 100%);
  background-color: color-mix(in srgb, currentColor 42%, transparent);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  background-size: 0% 100%;
  background-position: 0 0;
  background-repeat: no-repeat;
}

.lyrics-surface :deep(.ml-char.ml-space) {
  width: 0.25em;
}

.lyrics-surface :deep(.ml-interlude) {
  padding-top: 0.35em;
  padding-bottom: 0.35em;
  pointer-events: none;
}

.lyrics-surface :deep(.ml-dots) {
  display: inline-flex;
  align-items: center;
  gap: 0.24em;
  transform-origin: left center;
}

.lyrics-surface :deep(.ml-dot) {
  width: 0.32em;
  height: 0.32em;
  border-radius: 50%;
  background: currentColor;
}

.lyrics-surface :deep(.ml-line--credit) {
  cursor: default;
}

.lyrics-surface :deep(.ml-line--credit .ml-main) {
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0;
  opacity: 0.55;
}
</style>
