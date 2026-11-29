<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { PhArrowCounterClockwise, PhMusicNotes, PhPause, PhPlay } from '@phosphor-icons/vue';
import GlassSelect from '@/components/GlassSelect.vue';
import { MINT_TRACKS } from '@/composables/useAmbientArt';
import { useSyncedLyrics, type TimedLyric } from '@/composables/useSyncedLyrics';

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

interface DemoToken {
  text: string;
  startMs: number;
  endMs: number;
}

interface DemoWord {
  tokens: DemoToken[];
  separator: string;
}

interface DemoLyricLine {
  index: number;
  startMs: number;
  endMs: number;
  text: string;
  words: DemoWord[];
}

interface DemoBreak {
  afterIndex: number;
  startMs: number;
  endMs: number;
}

const mbdtfTrack = ref(MINT_TRACKS[0]!);
const { lines: rawLrc, status: lyricsStatus } = useSyncedLyrics(mbdtfTrack);

const lyricsSource = ref<LyricsSourceId>('lyricsplus');
const timingMode = ref<LyricsTimingMode>('character');
const lyricsSize = ref<LyricsSize>('medium');
const surfaceMode = ref<LyricsSurface>('immersive');

const sourceLabels: { id: LyricsSourceId; label: string; hint: string }[] = [
  { id: 'lyricsplus', label: 'LyricsPlus', hint: 'Syllable' },
  { id: 'betterlyrics', label: 'Better Lyrics', hint: 'Word' },
  { id: 'lrcmux', label: 'LrcMux', hint: 'Synced' },
  { id: 'karalyr', label: 'Karalyr', hint: 'Syllable' },
  { id: 'liriqo', label: 'LiriQo', hint: 'Line' },
  { id: 'lyrica', label: 'Lyrica', hint: 'Synced' },
  { id: 'auto', label: 'Auto', hint: 'Fallback chain' },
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
  lines: DemoLyricLine[];
  breaks: DemoBreak[];
} {
  const sung = timed.filter((entry) => entry.text.trim().length > 0);
  const breaks: DemoBreak[] = [];
  const lines: DemoLyricLine[] = sung.map((entry, idx) => {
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

    const words: DemoWord[] = wordParts.map((parts, wIdx) => {
      const tokens: DemoToken[] = parts.map((part) => {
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

const built = computed(() => buildDemoLines(rawLrc.value, mbdtfTrack.value.durationMs));
const lines = computed(() => built.value.lines);
const breaks = computed(() => built.value.breaks);

const firstLineStartMs = computed(() => lines.value[0]?.startMs ?? 0);
const totalDurationMs = computed(() => mbdtfTrack.value.durationMs);

const LIFT_MS = 600;
const isPlaying = ref(true);
const positionMs = ref(0);
const following = ref(true);
const scrollerRef = ref<HTMLElement | null>(null);

watch(
  lines,
  (nextLines) => {
    if (nextLines.length > 0 && positionMs.value < nextLines[0]!.startMs) {
      positionMs.value = nextLines[0]!.startMs;
    }
  },
  { immediate: true },
);

const activeBreak = computed<DemoBreak | null>(() => {
  const pos = positionMs.value;
  return breaks.value.find((b) => pos >= b.startMs && pos < b.endMs) ?? null;
});

const activeLineIndex = computed(() => {
  if (activeBreak.value) return activeBreak.value.afterIndex;
  const list = lines.value;
  if (list.length === 0) return -1;
  const pos = positionMs.value;
  let active = 0;
  for (let i = 0; i < list.length; i++) {
    if (pos >= list[i]!.startMs) active = i;
    else break;
  }
  return active;
});

const breakStyle = computed(() => {
  const brk = activeBreak.value;
  if (!brk) return undefined;
  const pos = positionMs.value;
  const span = Math.max(1, brk.endMs - brk.startMs);
  const progress = Math.min(1, Math.max(0, (pos - brk.startMs) / span));
  const enter = Math.min(1, Math.max(0, (pos - brk.startMs) / 260));
  const exit = Math.min(1, Math.max(0, (pos - (brk.endMs - 320)) / 320));
  return {
    '--break-progress': progress.toFixed(3),
    '--break-in': enter.toFixed(3),
    '--break-exit': exit.toFixed(3),
  };
});

const fontSizePx = computed(() => {
  const opt = sizeOptions.find((s) => s.id === lyricsSize.value) ?? sizeOptions[1]!;
  return surfaceMode.value === 'immersive' ? opt.immersivePx : opt.compactPx;
});

const providerDisplayName = computed(
  () => sourceLabels.find((s) => s.id === lyricsSource.value)?.label ?? 'LyricsPlus',
);

function tokenFillProgress(token: DemoToken): number {
  const pos = positionMs.value;
  if (pos <= token.startMs) return 0;
  if (pos >= token.endMs) return 1;
  const duration = Math.max(1, token.endMs - token.startMs);
  const raw = (pos - token.startMs) / duration;
  if (timingMode.value === 'syllable') return raw >= 0.12 ? 1 : 0;
  return raw;
}

function tokenLiftPx(startMs: number): string {
  const elapsed = positionMs.value - startMs;
  if (elapsed <= 0 || elapsed >= LIFT_MS) return '0px';
  const wave = Math.sin((elapsed / LIFT_MS) * Math.PI);
  return `${(-2.4 * wave).toFixed(2)}px`;
}

function wordFillProgress(word: DemoWord): number {
  const first = word.tokens[0];
  const last = word.tokens[word.tokens.length - 1];
  if (!first || !last) return 0;
  const pos = positionMs.value;
  if (pos <= first.startMs) return 0;
  if (pos >= last.endMs) return 1;
  return timingMode.value === 'character'
    ? (pos - first.startMs) / Math.max(1, last.endMs - first.startMs)
    : 1;
}

function wordStartMs(word: DemoWord): number {
  return word.tokens[0]?.startMs ?? 0;
}

function seekToMs(ms: number): void {
  clearAutoFollowTimer();
  positionMs.value = ms;
  following.value = true;
  window.requestAnimationFrame(() => scrollToActive());
}

function resetDemo(): void {
  clearAutoFollowTimer();
  positionMs.value = firstLineStartMs.value;
  following.value = true;
  isPlaying.value = true;
  window.requestAnimationFrame(() => scrollToActive());
}

const AUTO_FOLLOW_IDLE_MS = 5000;
let autoFollowTimer: number | null = null;
let programmaticScrollUntil = 0;

function clearAutoFollowTimer(): void {
  if (autoFollowTimer !== null) {
    window.clearTimeout(autoFollowTimer);
    autoFollowTimer = null;
  }
}

function scheduleAutoFollow(): void {
  clearAutoFollowTimer();
  autoFollowTimer = window.setTimeout(() => {
    autoFollowTimer = null;
    following.value = true;
    scrollToActive();
  }, AUTO_FOLLOW_IDLE_MS);
}

function onManualScroll(): void {
  stopChase();
  following.value = false;
  scheduleAutoFollow();
}

function onScrollerScroll(): void {
  if (performance.now() < programmaticScrollUntil) return;
  stopChase();
  following.value = false;
  scheduleAutoFollow();
}

function onLyricsActivity(): void {
  if (!following.value) {
    scheduleAutoFollow();
  }
}

let chaseTarget: number | null = null;
let chaseRaf = 0;
let chaseLast = 0;

function stopChase(): void {
  if (chaseRaf !== 0) window.cancelAnimationFrame(chaseRaf);
  chaseRaf = 0;
  chaseLast = 0;
  chaseTarget = null;
}

function setScrollTopProgrammatic(body: HTMLElement, nextTop: number): void {
  programmaticScrollUntil = performance.now() + 80;
  body.scrollTop = nextTop;
}

function chaseStep(now: number): void {
  const body = scrollerRef.value;
  if (!body || !following.value || chaseTarget === null) {
    stopChase();
    return;
  }
  const dt = chaseLast === 0 ? 16 : Math.min(64, now - chaseLast);
  chaseLast = now;
  const maxScroll = Math.max(0, body.scrollHeight - body.clientHeight);
  const target = Math.min(maxScroll, Math.max(0, chaseTarget));
  const dist = target - body.scrollTop;
  if (Math.abs(dist) < 0.5) {
    setScrollTopProgrammatic(body, target);
    stopChase();
    return;
  }
  setScrollTopProgrammatic(body, body.scrollTop + dist * (1 - Math.exp(-dt / 110)));
  chaseRaf = window.requestAnimationFrame(chaseStep);
}

function scrollToActive(animate = true): void {
  if (!following.value || !scrollerRef.value) return;
  const body = scrollerRef.value;
  const targetNode = body.querySelector<HTMLElement>(
    activeBreak.value ? '.mint-lyric-break' : '.mint-lyric-line.is-active',
  );
  if (!targetNode) return;
  const ratio = surfaceMode.value === 'immersive' ? 0.36 : 0.26;
  const top =
    body.scrollTop +
    targetNode.getBoundingClientRect().top -
    body.getBoundingClientRect().top -
    body.clientHeight * ratio;
  const maxScroll = Math.max(0, body.scrollHeight - body.clientHeight);
  const clamped = Math.min(maxScroll, Math.max(0, top));
  if (!animate) {
    stopChase();
    setScrollTopProgrammatic(body, clamped);
    return;
  }
  chaseTarget = clamped;
  if (chaseRaf === 0) {
    chaseLast = 0;
    chaseRaf = window.requestAnimationFrame(chaseStep);
  }
}

function resumeFollowing(): void {
  clearAutoFollowTimer();
  following.value = true;
  scrollToActive();
}

watch([activeLineIndex, activeBreak, lyricsSize, surfaceMode], () => {
  window.requestAnimationFrame(() => scrollToActive());
});

const rootRef = ref<HTMLElement | null>(null);
let isInView = true;
let observer: IntersectionObserver | null = null;
let rafId = 0;
let lastFrame = 0;

function tick(now: number): void {
  if (lastFrame !== 0 && isPlaying.value && isInView && lines.value.length > 0) {
    const dt = Math.min(80, now - lastFrame);
    const nextPos = positionMs.value + dt;
    positionMs.value = nextPos >= totalDurationMs.value ? firstLineStartMs.value : nextPos;
  }
  lastFrame = now;
  rafId = window.requestAnimationFrame(tick);
}

onMounted(() => {
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) isPlaying.value = false;
  if (typeof IntersectionObserver !== 'undefined' && rootRef.value) {
    observer = new IntersectionObserver(
      (entries) => {
        isInView = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: '120px' },
    );
    observer.observe(rootRef.value);
  }
  window.requestAnimationFrame(() => scrollToActive(false));
  rafId = window.requestAnimationFrame(tick);
});

onBeforeUnmount(() => {
  if (rafId) window.cancelAnimationFrame(rafId);
  if (autoFollowTimer !== null) window.clearTimeout(autoFollowTimer);
  observer?.disconnect();
  stopChase();
});
</script>

<template>
  <div ref="rootRef" class="grid gap-6 lg:grid-cols-12 lg:items-stretch">
    <!-- Left: Authentic Mint LyricsPanel (matches exact height of right Settings card on desktop) -->
    <div class="relative h-[460px] lg:col-span-7 lg:h-auto">
      <div
        class="clear-glass absolute inset-0 flex flex-col overflow-hidden rounded-[24px] text-white"
        :class="surfaceMode === 'immersive' ? 'lyrics--immersive' : 'lyrics--compact'"
      >
      <img
        v-if="surfaceMode === 'immersive'"
        src="/mockups/art/mbdtf.jpg"
        alt=""
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 h-full w-full scale-115 object-cover opacity-35 blur-2xl transition-opacity duration-300"
      />

      <!-- Header matching LyricsPanel.vue -->
      <div class="relative z-10 flex items-center justify-between border-b clear-divider px-5 py-3.5">
        <div class="flex min-w-0 items-center gap-3">
          <img
            src="/mockups/art/mbdtf.jpg"
            alt="My Beautiful Dark Twisted Fantasy album artwork"
            width="36"
            height="36"
            class="h-9 w-9 shrink-0 rounded-lg object-cover shadow-md"
          />
          <div class="min-w-0">
            <p class="truncate text-[13.5px] font-bold tracking-[-0.02em] text-white">
              Devil In A New Dress
            </p>
            <p class="truncate text-[11.5px] text-white/60">
              Kanye West · My Beautiful Dark Twisted Fantasy
            </p>
          </div>
        </div>

        <div class="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            class="inline-flex h-7 items-center gap-1.5 rounded-full bg-white px-3 text-[11px] font-semibold text-[#111114] transition-colors hover:bg-white/90"
            @click="isPlaying = !isPlaying"
          >
            <PhPause v-if="isPlaying" :size="11" weight="fill" />
            <PhPlay v-else :size="11" weight="fill" />
            <span>{{ isPlaying ? 'Pause' : 'Play' }}</span>
          </button>
          <button
            type="button"
            class="clear-glass-inner inline-flex h-7 w-7 items-center justify-center rounded-full text-white/75 transition-colors hover:text-white"
            aria-label="Restart lyrics"
            @click="resetDemo"
          >
            <PhArrowCounterClockwise :size="12" />
          </button>
        </div>
      </div>

      <!-- Transcript Body -->
      <div
        ref="scrollerRef"
        class="lyrics-surface relative z-10 flex-1 overflow-y-auto px-6 py-9"
        :style="{ '--lyric-size': fontSizePx }"
        @wheel.passive="onManualScroll"
        @touchstart.passive="onManualScroll"
        @touchmove.passive="onManualScroll"
        @scroll.passive="onScrollerScroll"
        @pointermove.passive="onLyricsActivity"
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

        <div v-else class="flex flex-col gap-6 pb-24">
          <template v-for="line in lines" :key="line.index">
            <p
              role="button"
              tabindex="0"
              class="mint-lyric-line text-left"
              :class="{
                'is-active': line.index === activeLineIndex && !activeBreak,
                'is-completed':
                  line.index < activeLineIndex ||
                  (activeBreak !== null && line.index <= activeBreak.afterIndex),
              }"
              @click="seekToMs(line.startMs)"
              @keydown.enter.prevent="seekToMs(line.startMs)"
              @keydown.space.prevent="seekToMs(line.startMs)"
            >
              <template v-if="timingMode === 'line' || line.index !== activeLineIndex || activeBreak">
                {{ line.text }}
              </template>

              <template v-else>
                <template v-for="(word, wIdx) in line.words" :key="wIdx">
                  <span class="inline-block align-top">
                    <template v-if="timingMode === 'character'">
                      <span
                        v-for="(token, tIdx) in word.tokens"
                        :key="tIdx"
                        class="mint-lyric-token"
                        :style="{
                          '--karaoke': tokenFillProgress(token).toFixed(3),
                          transform: `translateY(${tokenLiftPx(token.startMs)})`,
                        }"
                      >{{ token.text }}</span>
                    </template>
                    <template v-else>
                      <span
                        class="mint-lyric-token"
                        :style="{
                          '--karaoke': wordFillProgress(word).toFixed(3),
                          transform: `translateY(${tokenLiftPx(wordStartMs(word))})`,
                        }"
                      >{{ word.tokens.map((t) => t.text).join('') }}</span>
                    </template>
                  </span>{{ word.separator }}
                </template>
              </template>
            </p>

            <!-- Exact Mint instrumental rest dots -->
            <p
              v-if="activeBreak && line.index === activeBreak.afterIndex"
              class="mint-lyric-break"
              :style="breakStyle"
              aria-label="Instrumental rest"
            >
              <span class="mint-break-dot" />
              <span class="mint-break-dot" />
              <span class="mint-break-dot" />
            </p>
          </template>

          <p class="pt-2 text-xs font-medium text-white/45">
            Lyrics provided by {{ providerDisplayName }}
            <span v-if="lyricsSource === 'auto'"> · ID3v2 SYLT → Apple Music → LRCLIB</span>
          </p>
        </div>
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
  --lyrics-ink: #ffffff;
  --lyrics-rest: rgb(255 255 255 / 35%);
  font-family: var(--font-lyrics);
  overscroll-behavior: contain;
  scrollbar-width: none;
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 10%, #000 84%, transparent 100%);
  mask-image: linear-gradient(to bottom, transparent 0%, #000 10%, #000 84%, transparent 100%);
}

.lyrics-surface::-webkit-scrollbar {
  display: none;
}

.mint-lyric-line {
  margin: 0;
  font-size: var(--lyric-size, 24px);
  line-height: 1.35;
  font-weight: 750;
  letter-spacing: -0.025em;
  color: var(--lyrics-rest);
  cursor: pointer;
  transform-origin: left center;
  transition:
    color 240ms ease-out,
    opacity 240ms ease-out,
    filter 280ms ease-out,
    transform 320ms cubic-bezier(0.22, 1, 0.36, 1),
    font-size 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.lyrics--compact .mint-lyric-line {
  font-weight: 600;
  line-height: 1.26;
  letter-spacing: -0.012em;
}

.lyrics--immersive .mint-lyric-line:not(.is-active) {
  filter: blur(1.2px);
  opacity: 0.45;
}

.lyrics--immersive .lyrics-surface:hover .mint-lyric-line:not(.is-active) {
  filter: none;
  opacity: 0.72;
}

.lyrics--compact .mint-lyric-line.is-completed {
  opacity: 0.5;
}

.mint-lyric-line.is-active {
  color: var(--lyrics-ink);
  filter: none;
  opacity: 1;
  transform: scale(1.025);
}

.mint-lyric-token {
  display: inline-block;
  --karaoke: 0;
  background-image: linear-gradient(
    90deg,
    var(--lyrics-ink) 0%,
    var(--lyrics-ink) calc(var(--karaoke) * 100%),
    var(--lyrics-rest) calc(var(--karaoke) * 100%),
    var(--lyrics-rest) 100%
  );
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  white-space: pre-wrap;
  will-change: transform;
}

.mint-lyric-break {
  --break-progress: 0;
  --break-in: 0;
  --break-exit: 0;
  display: flex;
  align-items: center;
  gap: 0.36em;
  min-height: 1.4em;
  margin: 0;
  font-size: var(--lyric-size, 24px);
  color: var(--lyrics-ink);
  opacity: calc(var(--break-in) * (1 - var(--break-exit)));
  filter: blur(calc(var(--break-exit) * 2.5px));
  transform: translateY(calc(var(--break-exit) * 4px)) scale(calc(1 - var(--break-exit) * 0.06));
  transform-origin: left center;
  pointer-events: none;
}

.mint-break-dot {
  flex: none;
  width: 0.22em;
  height: 0.22em;
  border-radius: 50%;
  background: currentColor;
  opacity: calc(0.15 + var(--break-lit, 0) * 0.85);
  transform: scale(calc(0.85 + var(--break-lit, 0) * 0.15));
}

.mint-break-dot:nth-child(1) { --break-lit: clamp(0, calc(var(--break-progress) * 3), 1); }
.mint-break-dot:nth-child(2) { --break-lit: clamp(0, calc(var(--break-progress) * 3 - 1), 1); }
.mint-break-dot:nth-child(3) { --break-lit: clamp(0, calc(var(--break-progress) * 3 - 2), 1); }

@media (prefers-reduced-motion: reduce) {
  .lyrics--immersive .mint-lyric-line:not(.is-active) {
    filter: none;
  }
  .mint-lyric-token {
    transform: none !important;
  }
}
</style>
