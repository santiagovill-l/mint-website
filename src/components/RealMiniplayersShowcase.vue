<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  PhArrowsInSimple,
  PhArrowsOut,
  PhChatTeardropText,
  PhDotsThree,
  PhList,
  PhMagnifyingGlass,
  PhPause,
  PhPlay,
  PhPushPin,
  PhRepeat,
  PhRepeatOnce,
  PhShuffle,
  PhSkipBack,
  PhSkipForward,
  PhSpeakerHigh,
  PhSpeakerLow,
  PhSpeakerNone,
  PhSpeakerSimpleSlash,
  PhX,
} from '@phosphor-icons/vue';
import { MINT_TRACKS, useAmbientArt, type MintTrack } from '@/composables/useAmbientArt';
import { useSyncedLyrics } from '@/composables/useSyncedLyrics';

/**
 * Exact 1:1 port of Mint's 3 curated miniplayers from `web/src/components/miniplayer/`:
 * 1. `square`          -> `MiniPlayerSquare.vue` (352 × 352) + `MiniPlayerControls.vue`
 * 2. `lcd`             -> `MiniPlayerLCD.vue`    (352 × 152) + `MiniPlayerControls.vue`
 * 3. `floating-island` -> `MiniPlayerIsland.vue` + `NovaIslandPlayer.vue`
 */
export type MiniplayerSkinId = 'square' | 'lcd' | 'floating-island';
type IslandCompactMode = 'dot' | 'compact' | 'expanded';

const props = defineProps<{
  skin: MiniplayerSkinId;
  track: MintTrack;
}>();

const emit = defineEmits<{
  'update:skin': [skin: MiniplayerSkinId];
}>();

const { setActiveTrack } = useAmbientArt();

const currentTrack = computed<MintTrack>(() => props.track);
const { lines: syncedLyrics, status: lyricsStatus } = useSyncedLyrics(currentTrack);

const keyColor = computed(() => {
  const [h, s, l] = currentTrack.value.keyHsl;
  return `hsl(${h} ${s}% ${Math.max(54, l)}%)`;
});

/* ---- Shared interactive playback state ---------------------------------- */
const isPlaying = ref(true);
const positionMs = ref(currentTrack.value.defaultPositionMs);
const shuffleOn = ref(false);
const repeatMode = ref<'off' | 'all' | 'one'>('off');
const volume = ref(0.78);
const previousVolume = ref(0.78);
const showRemaining = ref(true);
const isPinned = ref(true);
const windowHovered = ref(false);

const durationMs = computed(() => currentTrack.value.durationMs || 0);
const remainingMs = computed(() => Math.max(0, durationMs.value - positionMs.value));
const volumePercent = computed(() => Math.round(volume.value * 100));

const currentTrackIndex = computed(() =>
  Math.max(0, MINT_TRACKS.findIndex((t) => t.id === currentTrack.value.id)),
);

watch(
  () => currentTrack.value.id,
  () => {
    positionMs.value = currentTrack.value.defaultPositionMs;
  },
);

function formatTime(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0:00';
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

const currentLabel = computed(() => formatTime(displayPositionMs.value));
const durationLabel = computed(() => {
  if (durationMs.value <= 0) return '0:00';
  return showRemaining.value
    ? `-${formatTime(Math.max(0, durationMs.value - displayPositionMs.value))}`
    : formatTime(durationMs.value);
});

const subtitle = computed(() =>
  [currentTrack.value.album, currentTrack.value.artist].filter(Boolean).join(' - '),
);

function togglePlayPause(): void {
  isPlaying.value = !isPlaying.value;
}

function playTrack(item: MintTrack): void {
  setActiveTrack(item.id);
  positionMs.value = item.defaultPositionMs;
  isPlaying.value = true;
}

function nextTrack(): void {
  const next = MINT_TRACKS[(currentTrackIndex.value + 1) % MINT_TRACKS.length]!;
  playTrack(next);
}

function prevTrack(): void {
  if (positionMs.value > 6000) {
    positionMs.value = 0;
    return;
  }
  const prev = MINT_TRACKS[(currentTrackIndex.value - 1 + MINT_TRACKS.length) % MINT_TRACKS.length]!;
  playTrack(prev);
}

function cycleRepeat(): void {
  repeatMode.value = repeatMode.value === 'off' ? 'all' : repeatMode.value === 'all' ? 'one' : 'off';
}

function toggleMute(): void {
  if (volume.value > 0) {
    previousVolume.value = volume.value;
    volume.value = 0;
  } else {
    volume.value = previousVolume.value || 0.78;
  }
}

function onVolumeInput(e: Event): void {
  volume.value = Number((e.target as HTMLInputElement).value);
}

/* ---- Exact ProgressBar.vue behavior (for Square & LCD) ------------------ */
const barRef = ref<HTMLElement | null>(null);
const isDragging = ref(false);
const isBarHovering = ref(false);
const dragPositionMs = ref(0);
const barCursor = ref(0);
let cleanupBarListeners: (() => void) | null = null;

const displayPositionMs = computed(() =>
  isDragging.value
    ? dragPositionMs.value
    : isIslandScrubbing.value
      ? islandScrubMs.value
      : positionMs.value,
);

const progressFraction = computed(() => {
  if (durationMs.value <= 0) return 0;
  return Math.max(0, Math.min(1, displayPositionMs.value / durationMs.value));
});

function barRatioFromEvent(event: PointerEvent | MouseEvent): number {
  const el = barRef.value;
  if (!el) return 0;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0) return 0;
  return Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
}

function onBarPointerDown(event: PointerEvent): void {
  if (durationMs.value <= 0) return;
  cleanupBarListeners?.();
  isDragging.value = true;
  const ratio = barRatioFromEvent(event);
  barCursor.value = ratio;
  dragPositionMs.value = Math.round(ratio * durationMs.value);
  event.preventDefault();

  const onMove = (e: PointerEvent) => {
    if (!isDragging.value) return;
    const r = barRatioFromEvent(e);
    barCursor.value = r;
    dragPositionMs.value = Math.round(r * durationMs.value);
  };

  const cleanup = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    if (cleanupBarListeners === cleanup) cleanupBarListeners = null;
  };

  const onUp = () => {
    if (!isDragging.value) {
      cleanup();
      return;
    }
    positionMs.value = dragPositionMs.value;
    isDragging.value = false;
    cleanup();
  };

  const onCancel = () => {
    isDragging.value = false;
    cleanup();
  };

  cleanupBarListeners = cleanup;
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
}

function onBarPointerMove(event: PointerEvent): void {
  if (!barRef.value) return;
  barCursor.value = barRatioFromEvent(event);
}

/* ---- Square skin hover / pin / mini-lyrics ------------------------------ */
const squareHovered = ref(false);
const squarePinnedControls = ref(true);
const squareLyricsVisible = ref(true);
const controlsVolumeOpen = ref(false);
const controlsOverflowOpen = ref(false);

const squareControlsActive = computed(() => squareHovered.value || squarePinnedControls.value);
const squareHidePlayback = computed(() => squarePinnedControls.value && !squareHovered.value);

const sungLyrics = computed(() => syncedLyrics.value.filter((l) => l.text.trim().length > 0));

const activeLyricIndex = computed(() => {
  const list = sungLyrics.value;
  let active = 0;
  for (let i = 0; i < list.length; i += 1) {
    if (displayPositionMs.value >= list[i]!.startMs) active = i;
    else break;
  }
  return active;
});

const currentLyricLine = computed(() => {
  const list = sungLyrics.value;
  if (list.length === 0) return currentTrack.value.title;
  return list[activeLyricIndex.value]?.text?.trim() || list[0]?.text?.trim() || '· · ·';
});

const squareControlsTop = computed(() => (squareHidePlayback.value ? 104 : 140));

/* ---- Exact 4-bar 16.8×14 canvas visualizer from MiniPlayerControls.vue -- */
const BAR_COUNT = 4;
const BAR_WIDTH = 2.8;
const BAR_GAP = 1.68;
const BAR_RADIUS = 1.4;
const MIN_HEIGHT = 2.1;
const CANVAS_WIDTH = 16.8;
const CANVAS_HEIGHT = 14;

const SYNTHETIC = [
  { speed: 1.9, phase: 0.0, floor: 0.45, ceiling: 1.0 },
  { speed: 1.3, phase: 1.7, floor: 0.28, ceiling: 0.82 },
  { speed: 2.3, phase: 3.1, floor: 0.34, ceiling: 0.92 },
  { speed: 1.1, phase: 0.6, floor: 0.22, ceiling: 0.7 },
];

const visualizerCanvas = ref<HTMLCanvasElement | null>(null);
const barLevels = Array<number>(BAR_COUNT).fill(0);
let vizRafId = 0;
let lastVizFrame = 0;
let cachedCanvas: HTMLCanvasElement | null = null;
let cachedCtx: CanvasRenderingContext2D | null = null;
let cachedDpr = 0;

function syntheticLevels(now: number): number[] {
  const seconds = now / 1000;
  return SYNTHETIC.map(({ speed, phase, floor, ceiling }) => {
    const primary = (Math.sin(seconds * speed + phase) + 1) / 2;
    const secondary = (Math.sin(seconds * speed * 0.37 + phase * 2) + 1) / 2;
    return floor + (ceiling - floor) * (primary * 0.7 + secondary * 0.3);
  });
}

function drawVisualizer(now: number): void {
  vizRafId = 0;
  const canvas = visualizerCanvas.value;
  if (!canvas || props.skin === 'floating-island') return;

  const interval = isPlaying.value ? 33 : 66;
  if (now - lastVizFrame < interval) {
    vizRafId = requestAnimationFrame(drawVisualizer);
    return;
  }
  lastVizFrame = now;

  if (cachedCanvas !== canvas) {
    cachedCanvas = canvas;
    cachedCtx = canvas.getContext('2d');
    cachedDpr = 0;
  }
  if (!cachedCtx) return;

  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(CANVAS_WIDTH * dpr);
  const h = Math.round(CANVAS_HEIGHT * dpr);
  if (canvas.width !== w || canvas.height !== h || cachedDpr !== dpr) {
    canvas.width = w;
    canvas.height = h;
    cachedDpr = dpr;
    cachedCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  cachedCtx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  cachedCtx.fillStyle = 'rgba(255, 255, 255, 0.85)';

  const targets = isPlaying.value ? syntheticLevels(now) : [0, 0, 0, 0];
  let maxLevel = 0;

  for (let i = 0; i < BAR_COUNT; i += 1) {
    const target = targets[i] ?? 0;
    const current = barLevels[i] ?? 0;
    let next = current + (target - current) * (target > current ? 0.5 : 0.14);
    if (!isPlaying.value && next < 0.002) next = 0;
    barLevels[i] = next;
    if (next > maxLevel) maxLevel = next;

    const barHeight = Math.max(MIN_HEIGHT, next * CANVAS_HEIGHT);
    const x = i * (BAR_WIDTH + BAR_GAP);
    const y = CANVAS_HEIGHT - barHeight;
    cachedCtx.beginPath();
    cachedCtx.roundRect(x, y, BAR_WIDTH, barHeight, BAR_RADIUS);
    cachedCtx.fill();
  }

  if (isPlaying.value || maxLevel > 0.002) {
    vizRafId = requestAnimationFrame(drawVisualizer);
  }
}

function startVisualizer(): void {
  if (vizRafId === 0 && props.skin !== 'floating-island') {
    vizRafId = requestAnimationFrame(drawVisualizer);
  }
}

watch([() => props.skin, isPlaying], async ([skin]) => {
  controlsVolumeOpen.value = false;
  controlsOverflowOpen.value = false;
  if (skin !== 'floating-island') {
    await nextTick();
    startVisualizer();
  }
});

/* ---- Floating Island (exact NovaIslandPlayer.vue) ----------------------- */
const islandIdleMode = ref<IslandCompactMode>('expanded');
const islandHovered = ref(false);
const islandModal = ref<'none' | 'queue' | 'lyrics' | 'search'>('none');
const islandVolumeOpen = ref(false);
const islandSearchQuery = ref('');
const islandSearchInputRef = ref<HTMLInputElement | null>(null);
const islandScrubberRef = ref<HTMLElement | null>(null);
const isIslandScrubbing = ref(false);
const islandScrubMs = ref(0);
let cleanupIslandScrub: (() => void) | null = null;
let islandLeaveTimer: ReturnType<typeof setTimeout> | null = null;

const islandEffectiveMode = computed<IslandCompactMode>(() => {
  if (islandModal.value !== 'none' || isIslandScrubbing.value || islandVolumeOpen.value || islandHovered.value) {
    return 'expanded';
  }
  return islandIdleMode.value;
});

const islandSearchSongs = computed(() => {
  const q = islandSearchQuery.value.trim().toLowerCase();
  if (!q) return MINT_TRACKS;
  return MINT_TRACKS.filter(
    (t) =>
      t.title.toLowerCase().includes(q) ||
      t.artist.toLowerCase().includes(q) ||
      t.album.toLowerCase().includes(q),
  );
});

function onIslandHover(): void {
  if (islandLeaveTimer) {
    clearTimeout(islandLeaveTimer);
    islandLeaveTimer = null;
  }
  islandHovered.value = true;
}

function onIslandLeave(): void {
  if (islandModal.value !== 'none' || isIslandScrubbing.value || islandVolumeOpen.value) return;
  if (islandLeaveTimer) clearTimeout(islandLeaveTimer);
  islandLeaveTimer = setTimeout(() => {
    islandHovered.value = false;
    islandLeaveTimer = null;
  }, 140);
}

function cycleIslandMode(): void {
  if (islandEffectiveMode.value === 'expanded') {
    islandIdleMode.value = 'compact';
    islandHovered.value = false;
  } else if (islandEffectiveMode.value === 'compact') {
    islandIdleMode.value = 'dot';
    islandHovered.value = false;
  } else {
    islandIdleMode.value = 'expanded';
    islandHovered.value = true;
  }
}

function setIslandMode(mode: IslandCompactMode): void {
  islandModal.value = 'none';
  islandVolumeOpen.value = false;
  islandIdleMode.value = mode;
  islandHovered.value = mode === 'expanded';
}

async function toggleIslandModal(modal: 'queue' | 'lyrics' | 'search'): Promise<void> {
  islandVolumeOpen.value = false;
  if (islandModal.value === modal) {
    islandModal.value = 'none';
  } else {
    islandModal.value = modal;
    if (modal === 'search') {
      await nextTick();
      islandSearchInputRef.value?.focus();
    }
  }
}

function calcIslandScrub(clientX: number): number {
  const el = islandScrubberRef.value;
  if (!el || !durationMs.value) return positionMs.value;
  const rect = el.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
  return Math.round(ratio * durationMs.value);
}

function onIslandScrubDown(event: PointerEvent): void {
  cleanupIslandScrub?.();
  isIslandScrubbing.value = true;
  islandScrubMs.value = calcIslandScrub(event.clientX);

  const onMove = (e: PointerEvent) => {
    if (!isIslandScrubbing.value) return;
    islandScrubMs.value = calcIslandScrub(e.clientX);
  };

  const cleanup = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    if (cleanupIslandScrub === cleanup) cleanupIslandScrub = null;
  };

  const onUp = (e: PointerEvent) => {
    if (!isIslandScrubbing.value) {
      cleanup();
      return;
    }
    positionMs.value = calcIslandScrub(e.clientX);
    isIslandScrubbing.value = false;
    cleanup();
  };

  cleanupIslandScrub = cleanup;
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
}

/* ---- Live playback clock ------------------------------------------------ */
let tickTimer: ReturnType<typeof setInterval> | null = null;

onMounted(() => {
  startVisualizer();
  tickTimer = setInterval(() => {
    if (!isPlaying.value || isDragging.value || isIslandScrubbing.value) return;
    const nextPos = positionMs.value + 250;
    if (nextPos >= durationMs.value && durationMs.value > 0) {
      if (repeatMode.value === 'one') positionMs.value = 0;
      else nextTrack();
    } else {
      positionMs.value = nextPos;
    }
  }, 250);
});

onBeforeUnmount(() => {
  if (vizRafId !== 0) cancelAnimationFrame(vizRafId);
  if (tickTimer) clearInterval(tickTimer);
  if (islandLeaveTimer) clearTimeout(islandLeaveTimer);
  cleanupBarListeners?.();
  cleanupIslandScrub?.();
});
</script>

<template>
  <div
    class="real-miniplayer-stage"
    :style="{ '--musicKeyColor': keyColor }"
    @click="
      controlsVolumeOpen = false;
      controlsOverflowOpen = false;
    "
  >
    <!-- =====================================================================
         1. SQUARE MINIPLAYER — Exact port of MiniPlayerSquare.vue (352 × 352)
         ===================================================================== -->
    <div
      v-if="skin === 'square'"
      class="miniplayer-root miniplayer-root--square"
      data-skin="square"
      @pointerenter="windowHovered = true"
      @pointerleave="windowHovered = false"
    >
      <div class="miniplayer-root-content">
        <section
          class="miniplayer-square-layout"
          data-skin="square"
          :style="{ '--square-controls-top': `${squareControlsTop}px` }"
          @mouseenter="squareHovered = true"
          @mouseleave="squareHovered = false"
          @click.self="squarePinnedControls = !squarePinnedControls"
        >
          <div class="square-artwork">
            <img :src="currentTrack.artworkUrl" :alt="currentTrack.title" draggable="false" />
          </div>

          <!-- Single-line mini lyrics (Cider's LyricView `type="single-line"`) -->
          <Transition name="lyric-drawer">
            <div
              v-if="squareLyricsVisible"
              class="mini-lyrics"
              :class="{ 'mini-lyrics-top': squareControlsActive }"
            >
              <div
                class="lyric-box"
                role="button"
                tabindex="0"
                title="Toggle mini lyrics"
                @click.stop="squareLyricsVisible = !squareLyricsVisible"
              >
                <div class="single-line-container">
                  <p :key="currentLyricLine" class="single-line-lyric">{{ currentLyricLine }}</p>
                </div>
              </div>
            </div>
          </Transition>

          <!-- Floating Controls Card 10px from bottom -->
          <Transition name="simple_fade">
            <div v-show="squareControlsActive" class="player-controls" @click.stop>
              <div class="position-relative">
                <button
                  v-show="squareHovered"
                  class="collapse-button"
                  type="button"
                  title="Compact Player"
                  aria-label="Compact Player"
                  @click.stop="emit('update:skin', 'lcd')"
                >
                  <PhArrowsInSimple :size="18" />
                </button>

                <!-- MiniPlayerControls (metadata-type="small") -->
                <div class="miniplayer-controls" :class="{ 'controls-hidden': squareHidePlayback }">
                  <div class="metadata-container">
                    <div class="small-metadata-layout">
                      <div class="c-metadata metadata-small">
                        <div class="metadata-text">
                          <div class="song-name" :title="currentTrack.title">
                            <span class="title-track">{{ currentTrack.title }}</span>
                          </div>
                          <div class="release-info" :title="subtitle">
                            <span class="subtitle-track">{{ subtitle }}</span>
                          </div>
                        </div>
                      </div>

                      <div class="miniplayer-visualizer" aria-hidden="true">
                        <canvas ref="visualizerCanvas" class="miniplayer-visualizer-canvas" />
                      </div>
                    </div>

                    <div class="am-progress-widget">
                      <div class="am-currenttime">{{ currentLabel }}</div>
                      <div class="am-progress">
                        <div
                          ref="barRef"
                          class="progress-bar"
                          :class="{ 'is-dragging': isDragging, 'is-hovering': isBarHovering }"
                          :style="{
                            '--progress-frac': String(progressFraction),
                            '--progress-cursor': String(barCursor),
                          }"
                          @pointerdown="onBarPointerDown"
                          @pointermove="onBarPointerMove"
                          @mouseenter="isBarHovering = true"
                          @mouseleave="isBarHovering = false"
                        >
                          <div class="progress-bar-content">
                            <div class="progress-background" />
                            <div class="progress-current" />
                          </div>
                          <div class="progress-cursor" :class="{ 'is-visible': isBarHovering || isDragging }" />
                        </div>
                      </div>
                      <div
                        class="am-duration clickable"
                        role="button"
                        tabindex="0"
                        @click="showRemaining = !showRemaining"
                      >
                        {{ durationLabel }}
                      </div>
                    </div>
                  </div>

                  <div class="controls-wrapper" :class="{ collapsed: squareHidePlayback }">
                    <div class="controls-collapsible">
                      <div class="controls-items">
                        <div class="start-buttons">
                          <div class="volume-popup-wrapper">
                            <button
                              type="button"
                              class="chrome-button"
                              :class="{ active: controlsVolumeOpen }"
                              :aria-label="`Volume ${volumePercent}%`"
                              @click.stop="
                                controlsVolumeOpen = !controlsVolumeOpen;
                                controlsOverflowOpen = false;
                              "
                            >
                              <span class="chrome-button-content">
                                <PhSpeakerSimpleSlash v-if="volumePercent === 0" :size="16" />
                                <PhSpeakerNone v-else-if="volumePercent < 25" :size="16" />
                                <PhSpeakerLow v-else-if="volumePercent < 50" :size="16" />
                                <PhSpeakerHigh v-else :size="16" />
                              </span>
                            </button>

                            <div v-if="controlsVolumeOpen" class="inline-volume-pill" @click.stop>
                              <input
                                type="range"
                                min="0"
                                max="1"
                                step="0.01"
                                :value="volume"
                                aria-label="Volume"
                                class="inline-volume-range"
                                @input="onVolumeInput"
                              />
                              <span class="inline-volume-pct">{{ volumePercent }}%</span>
                            </div>
                          </div>

                          <div class="overflow-wrapper">
                            <button
                              type="button"
                              class="chrome-button"
                              :class="{ active: controlsOverflowOpen }"
                              aria-label="More"
                              @click.stop="
                                controlsOverflowOpen = !controlsOverflowOpen;
                                controlsVolumeOpen = false;
                              "
                            >
                              <span class="chrome-button-content">
                                <PhDotsThree :size="18" weight="bold" />
                              </span>
                            </button>

                            <div v-if="controlsOverflowOpen" class="inline-overflow-menu" @click.stop>
                              <p class="mp-menu-title">Mini player layout</p>
                              <button
                                type="button"
                                class="mp-menu-item"
                                @click="
                                  emit('update:skin', 'square');
                                  controlsOverflowOpen = false;
                                "
                              >
                                Square
                              </button>
                              <button
                                type="button"
                                class="mp-menu-item"
                                @click="
                                  emit('update:skin', 'lcd');
                                  controlsOverflowOpen = false;
                                "
                              >
                                Compact
                              </button>
                              <div class="mp-menu-sep" />
                              <button
                                type="button"
                                class="mp-menu-item"
                                @click="
                                  squareLyricsVisible = !squareLyricsVisible;
                                  controlsOverflowOpen = false;
                                "
                              >
                                Toggle Mini Lyrics
                              </button>
                            </div>
                          </div>
                        </div>

                        <div class="center-buttons">
                          <div class="am-playback-actions">
                            <button
                              type="button"
                              class="ctl"
                              :class="{ on: shuffleOn }"
                              aria-label="Shuffle"
                              @click="shuffleOn = !shuffleOn"
                            >
                              <PhShuffle :size="17" />
                            </button>
                            <button type="button" class="ctl" aria-label="Previous" @click="prevTrack">
                              <PhSkipBack :size="17" weight="fill" />
                            </button>
                            <button
                              type="button"
                              class="ctl ctl--play"
                              :aria-label="isPlaying ? 'Pause' : 'Play'"
                              @click="togglePlayPause"
                            >
                              <PhPause v-if="isPlaying" :size="19" weight="fill" />
                              <PhPlay v-else :size="19" weight="fill" />
                            </button>
                            <button type="button" class="ctl" aria-label="Next" @click="nextTrack">
                              <PhSkipForward :size="17" weight="fill" />
                            </button>
                            <button
                              type="button"
                              class="ctl"
                              :class="{ on: repeatMode !== 'off' }"
                              aria-label="Repeat"
                              @click="cycleRepeat"
                            >
                              <PhRepeatOnce v-if="repeatMode === 'one'" :size="17" />
                              <PhRepeat v-else :size="17" />
                            </button>
                          </div>
                        </div>

                        <div class="end-buttons">
                          <button
                            type="button"
                            class="chrome-button"
                            :class="{ active: squareLyricsVisible }"
                            aria-label="Lyrics"
                            @click="squareLyricsVisible = !squareLyricsVisible"
                          >
                            <span class="chrome-button-content">
                              <PhChatTeardropText :size="18" />
                            </span>
                          </button>
                          <button
                            type="button"
                            class="chrome-button"
                            aria-label="Queue"
                            @click="nextTrack"
                          >
                            <span class="chrome-button-content">
                              <PhList :size="18" />
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Transition>
        </section>

        <!-- Hover Titlebar (from MiniPlayerLayout.vue) -->
        <header class="miniplayer-titlebar">
          <div class="miniplayer-titlebar-buttons" :class="{ 'is-visible': windowHovered }">
            <button
              class="miniplayer-window-btn"
              :class="{ on: isPinned }"
              type="button"
              :aria-pressed="isPinned"
              title="Keep on top"
              @click.stop="isPinned = !isPinned"
            >
              <PhPushPin :size="15" :weight="isPinned ? 'fill' : 'regular'" />
            </button>
            <button
              class="miniplayer-window-btn"
              type="button"
              title="Switch to Compact"
              @click.stop="emit('update:skin', 'lcd')"
            >
              <PhX :size="15" />
            </button>
          </div>
        </header>
      </div>
    </div>

    <!-- =====================================================================
         2. COMPACT / LCD MINIPLAYER — Exact port of MiniPlayerLCD.vue (352 × 152)
         ===================================================================== -->
    <div
      v-else-if="skin === 'lcd'"
      class="miniplayer-root miniplayer-root--lcd"
      data-skin="lcd"
      @pointerenter="windowHovered = true"
      @pointerleave="windowHovered = false"
    >
      <!-- Immersive blurred artwork wash behind LCD -->
      <div class="miniplayer-ambient-background" aria-hidden="true">
        <img :src="currentTrack.artworkUrl" alt="" class="miniplayer-ambient-img" />
        <div class="miniplayer-ambient-scrim" />
      </div>

      <div class="miniplayer-root-content">
        <section class="lcd-miniplayer" data-skin="lcd">
          <div class="miniplayer-controls">
            <div class="metadata-container">
              <div class="lcd-metadata-layout">
                <div
                  class="artwork"
                  role="button"
                  tabindex="0"
                  title="Expand to Square miniplayer"
                  @click="emit('update:skin', 'square')"
                >
                  <img :src="currentTrack.artworkUrl" :alt="currentTrack.title" class="artwork-media" draggable="false" />
                </div>

                <div class="split-metadata">
                  <div class="c-metadata metadata-small">
                    <div class="metadata-text">
                      <div class="song-name" :title="currentTrack.title">
                        <span class="title-track">{{ currentTrack.title }}</span>
                      </div>
                      <div class="release-info" :title="subtitle">
                        <span class="subtitle-track">{{ subtitle }}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div class="miniplayer-visualizer" aria-hidden="true">
                  <canvas ref="visualizerCanvas" class="miniplayer-visualizer-canvas" />
                </div>
              </div>

              <div class="am-progress-widget">
                <div class="am-currenttime">{{ currentLabel }}</div>
                <div class="am-progress">
                  <div
                    ref="barRef"
                    class="progress-bar"
                    :class="{ 'is-dragging': isDragging, 'is-hovering': isBarHovering }"
                    :style="{
                      '--progress-frac': String(progressFraction),
                      '--progress-cursor': String(barCursor),
                    }"
                    @pointerdown="onBarPointerDown"
                    @pointermove="onBarPointerMove"
                    @mouseenter="isBarHovering = true"
                    @mouseleave="isBarHovering = false"
                  >
                    <div class="progress-bar-content">
                      <div class="progress-background" />
                      <div class="progress-current" />
                    </div>
                    <div class="progress-cursor" :class="{ 'is-visible': isBarHovering || isDragging }" />
                  </div>
                </div>
                <div
                  class="am-duration clickable"
                  role="button"
                  tabindex="0"
                  @click="showRemaining = !showRemaining"
                >
                  {{ durationLabel }}
                </div>
              </div>
            </div>

            <div class="controls-wrapper">
              <div class="controls-collapsible">
                <div class="controls-items">
                  <div class="start-buttons">
                    <div class="volume-popup-wrapper">
                      <button
                        type="button"
                        class="chrome-button"
                        :class="{ active: controlsVolumeOpen }"
                        :aria-label="`Volume ${volumePercent}%`"
                        @click.stop="
                          controlsVolumeOpen = !controlsVolumeOpen;
                          controlsOverflowOpen = false;
                        "
                      >
                        <span class="chrome-button-content">
                          <PhSpeakerSimpleSlash v-if="volumePercent === 0" :size="16" />
                          <PhSpeakerNone v-else-if="volumePercent < 25" :size="16" />
                          <PhSpeakerLow v-else-if="volumePercent < 50" :size="16" />
                          <PhSpeakerHigh v-else :size="16" />
                        </span>
                      </button>

                      <div v-if="controlsVolumeOpen" class="inline-volume-pill" @click.stop>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.01"
                          :value="volume"
                          aria-label="Volume"
                          class="inline-volume-range"
                          @input="onVolumeInput"
                        />
                        <span class="inline-volume-pct">{{ volumePercent }}%</span>
                      </div>
                    </div>

                    <div class="overflow-wrapper">
                      <button
                        type="button"
                        class="chrome-button"
                        :class="{ active: controlsOverflowOpen }"
                        aria-label="More"
                        @click.stop="
                          controlsOverflowOpen = !controlsOverflowOpen;
                          controlsVolumeOpen = false;
                        "
                      >
                        <span class="chrome-button-content">
                          <PhDotsThree :size="18" weight="bold" />
                        </span>
                      </button>

                      <div v-if="controlsOverflowOpen" class="inline-overflow-menu" @click.stop>
                        <p class="mp-menu-title">Mini player layout</p>
                        <button
                          type="button"
                          class="mp-menu-item"
                          @click="
                            emit('update:skin', 'square');
                            controlsOverflowOpen = false;
                          "
                        >
                          Square
                        </button>
                        <button
                          type="button"
                          class="mp-menu-item"
                          @click="
                            emit('update:skin', 'lcd');
                            controlsOverflowOpen = false;
                          "
                        >
                          Compact
                        </button>
                      </div>
                    </div>
                  </div>

                  <div class="center-buttons">
                    <div class="am-playback-actions">
                      <button
                        type="button"
                        class="ctl"
                        :class="{ on: shuffleOn }"
                        aria-label="Shuffle"
                        @click="shuffleOn = !shuffleOn"
                      >
                        <PhShuffle :size="17" />
                      </button>
                      <button type="button" class="ctl" aria-label="Previous" @click="prevTrack">
                        <PhSkipBack :size="17" weight="fill" />
                      </button>
                      <button
                        type="button"
                        class="ctl ctl--play"
                        :aria-label="isPlaying ? 'Pause' : 'Play'"
                        @click="togglePlayPause"
                      >
                        <PhPause v-if="isPlaying" :size="19" weight="fill" />
                        <PhPlay v-else :size="19" weight="fill" />
                      </button>
                      <button type="button" class="ctl" aria-label="Next" @click="nextTrack">
                        <PhSkipForward :size="17" weight="fill" />
                      </button>
                      <button
                        type="button"
                        class="ctl"
                        :class="{ on: repeatMode !== 'off' }"
                        aria-label="Repeat"
                        @click="cycleRepeat"
                      >
                        <PhRepeatOnce v-if="repeatMode === 'one'" :size="17" />
                        <PhRepeat v-else :size="17" />
                      </button>
                    </div>
                  </div>

                  <div class="end-buttons">
                    <button
                      type="button"
                      class="chrome-button"
                      aria-label="Lyrics"
                      @click="emit('update:skin', 'square')"
                    >
                      <span class="chrome-button-content">
                        <PhChatTeardropText :size="18" />
                      </span>
                    </button>
                    <button
                      type="button"
                      class="chrome-button"
                      aria-label="Queue"
                      @click="nextTrack"
                    >
                      <span class="chrome-button-content">
                        <PhList :size="18" />
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Hover Titlebar (from MiniPlayerLayout.vue) -->
        <header class="miniplayer-titlebar">
          <div class="miniplayer-titlebar-buttons" :class="{ 'is-visible': windowHovered }">
            <button
              class="miniplayer-window-btn"
              :class="{ on: isPinned }"
              type="button"
              :aria-pressed="isPinned"
              title="Keep on top"
              @click.stop="isPinned = !isPinned"
            >
              <PhPushPin :size="15" :weight="isPinned ? 'fill' : 'regular'" />
            </button>
            <button
              class="miniplayer-window-btn"
              type="button"
              title="Switch to Square"
              @click.stop="emit('update:skin', 'square')"
            >
              <PhX :size="15" />
            </button>
          </div>
        </header>
      </div>
    </div>

    <!-- =====================================================================
         3. FLOATING ISLAND — Exact port of MiniPlayerIsland.vue + NovaIslandPlayer.vue
         ===================================================================== -->
    <div v-else class="miniplayer-island-host">
      <div
        class="nova-floating-island-wrapper pos-top material-dark"
        :class="{
          'mode-dot': islandEffectiveMode === 'dot',
          'mode-compact': islandEffectiveMode === 'compact',
          'mode-expanded': islandEffectiveMode === 'expanded',
          'has-modal': islandModal !== 'none',
          'has-song': true,
        }"
        @mouseenter="onIslandHover"
        @mouseleave="onIslandLeave"
        @click.stop
      >
        <!-- Floating Popup (Search / Queue / Lyrics) -->
        <Transition name="island-popup">
          <div
            v-if="islandModal !== 'none'"
            class="island-popup"
            :class="islandModal === 'search' ? 'island-popup--search' : 'island-popup--queue'"
          >
            <template v-if="islandModal === 'search'">
              <header class="island-search-head">
                <div class="island-search-input-wrap">
                  <span class="island-search-icon">
                    <PhMagnifyingGlass :size="15" />
                  </span>
                  <input
                    ref="islandSearchInputRef"
                    v-model="islandSearchQuery"
                    class="island-search-input"
                    type="text"
                    placeholder="Search..."
                    @keydown.escape.stop="islandModal = 'none'"
                  />
                  <button
                    v-if="islandSearchQuery"
                    class="island-search-clear"
                    type="button"
                    aria-label="Clear search"
                    @click="islandSearchQuery = ''"
                  >
                    <PhX :size="11" />
                  </button>
                </div>
                <button class="island-popup-close" type="button" aria-label="Close" @click="islandModal = 'none'">
                  <PhX :size="13" />
                </button>
              </header>

              <div class="island-search-body">
                <div class="island-search-label">
                  <span>{{ islandSearchQuery.trim() ? 'Results' : 'Recent & Library' }}</span>
                </div>
                <div class="island-search-songs">
                  <div
                    v-for="songItem in islandSearchSongs"
                    :key="songItem.id"
                    class="island-search-row"
                    @click="
                      playTrack(songItem);
                      islandModal = 'none';
                    "
                  >
                    <div class="island-search-row-art">
                      <img :src="songItem.artworkUrl" alt="" draggable="false" />
                      <div class="island-search-row-hover-play">
                        <PhPlay :size="11" weight="fill" />
                      </div>
                    </div>
                    <div class="island-search-row-meta">
                      <div class="island-search-row-title text-truncate">{{ songItem.title }}</div>
                      <div class="island-search-row-subtitle text-truncate">
                        {{ songItem.artist }} · {{ songItem.album }}
                      </div>
                    </div>
                    <span class="island-search-row-duration">{{ formatTime(songItem.durationMs) }}</span>
                  </div>
                </div>
              </div>
            </template>

            <template v-else>
              <header class="island-popup-head">
                <div class="island-popup-tabs">
                  <button
                    class="island-popup-tab"
                    :class="{ on: islandModal === 'queue' }"
                    type="button"
                    @click="islandModal = 'queue'"
                  >
                    <PhList :size="15" />
                    <span>Queue</span>
                  </button>
                  <button
                    class="island-popup-tab"
                    :class="{ on: islandModal === 'lyrics' }"
                    type="button"
                    @click="islandModal = 'lyrics'"
                  >
                    <PhChatTeardropText :size="15" />
                    <span>Lyrics</span>
                  </button>
                </div>
                <button class="island-popup-close" type="button" aria-label="Close" @click="islandModal = 'none'">
                  <PhX :size="13" />
                </button>
              </header>

              <div class="island-popup-body">
                <div v-if="islandModal === 'queue'" class="island-search-body">
                  <div class="island-search-songs">
                    <div
                      v-for="songItem in MINT_TRACKS"
                      :key="songItem.id"
                      class="island-search-row"
                      :class="{ 'is-current': songItem.id === currentTrack.id }"
                      @click="playTrack(songItem)"
                    >
                      <div class="island-search-row-art">
                        <img :src="songItem.artworkUrl" alt="" draggable="false" />
                        <div class="island-search-row-hover-play">
                          <PhPlay :size="11" weight="fill" />
                        </div>
                      </div>
                      <div class="island-search-row-meta">
                        <div class="island-search-row-title text-truncate">{{ songItem.title }}</div>
                        <div class="island-search-row-subtitle text-truncate">{{ songItem.artist }}</div>
                      </div>
                      <span v-if="songItem.id === currentTrack.id" class="island-now-tag">Now Playing</span>
                      <span v-else class="island-search-row-duration">{{ formatTime(songItem.durationMs) }}</span>
                    </div>
                  </div>
                </div>

                <div v-else class="island-lyrics-body">
                  <p v-if="lyricsStatus === 'loading'" class="island-lyrics-status">Loading lyrics…</p>
                  <p v-else-if="sungLyrics.length === 0" class="island-lyrics-status">No synced lyrics available.</p>
                  <button
                    v-for="(line, idx) in sungLyrics"
                    :key="`${line.startMs}-${idx}`"
                    type="button"
                    class="island-lyric-row"
                    :class="{ 'is-active': idx === activeLyricIndex, 'is-past': idx < activeLyricIndex }"
                    @click="positionMs = line.startMs"
                  >
                    {{ line.text }}
                  </button>
                </div>
              </div>
            </template>
          </div>
        </Transition>

        <!-- Exact NovaIslandPlayer Pill -->
        <div
          class="nova-player-pill"
          :class="[
            `pill--${islandEffectiveMode}`,
            {
              'is-active': true,
              'is-playing': isPlaying,
              'is-scrubbing': isIslandScrubbing,
            },
          ]"
          @dblclick="cycleIslandMode"
        >
          <div class="nova-ambient" aria-hidden="true" />

          <div
            class="nova-artwork-badge"
            :title="`${currentTrack.title} · ${currentTrack.artist}`"
            @click="
              islandEffectiveMode === 'dot'
                ? setIslandMode('compact')
                : setIslandMode('expanded')
            "
          >
            <img :src="currentTrack.artworkUrl" :alt="currentTrack.album" draggable="false" />
            <div v-if="islandEffectiveMode !== 'dot'" class="nova-artwork-overlay">
              <PhArrowsOut :size="13" />
            </div>
          </div>

          <div
            class="nova-meta"
            :title="`${currentTrack.title} · ${currentTrack.artist}`"
            @click="islandEffectiveMode === 'compact' && setIslandMode('expanded')"
          >
            <div class="nova-title">
              <span class="nova-title-text">{{ currentTrack.title }}</span>
            </div>
            <div class="nova-artist">{{ currentTrack.artist }}</div>
          </div>

          <div
            class="nova-scrubber"
            role="slider"
            aria-label="Progress"
            :aria-valuenow="displayPositionMs"
            :aria-valuemax="durationMs"
            @pointerdown.stop
          >
            <span class="nova-scrubber-time">{{ currentLabel }}</span>
            <div ref="islandScrubberRef" class="nova-scrubber-track" @pointerdown="onIslandScrubDown">
              <div class="nova-scrubber-fill" :style="{ transform: `scaleX(${progressFraction})` }" />
            </div>
            <span class="nova-scrubber-time nova-scrubber-time--right">
              -{{ formatTime(remainingMs) }}
            </span>
          </div>

          <div class="nova-transport">
            <button type="button" class="nova-btn nova-btn--prev" aria-label="Previous" @click.stop="prevTrack">
              <PhSkipBack :size="13" weight="fill" />
            </button>
            <button
              type="button"
              class="nova-btn nova-btn--primary nova-btn--play"
              :aria-label="isPlaying ? 'Pause' : 'Play'"
              @click.stop="togglePlayPause"
            >
              <PhPause v-if="isPlaying" :size="13" weight="fill" />
              <PhPlay v-else :size="13" weight="fill" />
            </button>
            <button type="button" class="nova-btn nova-btn--next" aria-label="Next" @click.stop="nextTrack">
              <PhSkipForward :size="13" weight="fill" />
            </button>
          </div>

          <div class="nova-actions">
            <button
              type="button"
              class="nova-btn"
              :class="{ on: islandVolumeOpen }"
              aria-label="Volume"
              @click.stop="
                islandVolumeOpen = !islandVolumeOpen;
                islandModal = 'none';
              "
            >
              <PhSpeakerSimpleSlash v-if="volumePercent === 0" :size="14" />
              <PhSpeakerLow v-else-if="volumePercent < 45" :size="14" />
              <PhSpeakerHigh v-else :size="14" />
            </button>

            <div class="nova-action-group">
              <button
                type="button"
                class="nova-btn"
                :class="{ on: islandModal === 'search' }"
                aria-label="Search"
                @click.stop="toggleIslandModal('search')"
              >
                <PhMagnifyingGlass :size="14" />
              </button>
              <button
                type="button"
                class="nova-btn"
                :class="{ on: islandModal === 'queue' }"
                aria-label="Queue"
                @click.stop="toggleIslandModal('queue')"
              >
                <PhList :size="15" />
              </button>
              <button
                type="button"
                class="nova-btn"
                :class="{ on: islandModal === 'lyrics' }"
                aria-label="Lyrics"
                @click.stop="toggleIslandModal('lyrics')"
              >
                <PhChatTeardropText :size="15" />
              </button>
            </div>
          </div>
        </div>

        <!-- Volume Popover -->
        <Transition name="island-popup">
          <div v-if="islandVolumeOpen && islandEffectiveMode === 'expanded'" class="nova-volume-popover" @click.stop>
            <button type="button" class="nova-btn" :aria-label="volumePercent === 0 ? 'Unmute' : 'Mute'" @click="toggleMute">
              <PhSpeakerSimpleSlash v-if="volumePercent === 0" :size="14" />
              <PhSpeakerHigh v-else :size="14" />
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              :value="volume"
              aria-label="Output volume"
              class="nova-volume-range"
              @input="onVolumeInput"
            />
            <span class="nova-scrubber-time">{{ volumePercent }}%</span>
          </div>
        </Transition>
      </div>

      <!-- Subtle state switcher for Dot / Compact / Expanded -->
      <div class="island-mode-bar">
        <button
          v-for="mode in (['dot', 'compact', 'expanded'] as const)"
          :key="mode"
          type="button"
          class="island-mode-chip"
          :class="{ active: islandEffectiveMode === mode }"
          @click.stop="setIslandMode(mode)"
        >
          {{ mode === 'dot' ? 'Dot' : mode === 'compact' ? 'Compact' : 'Expanded' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.real-miniplayer-stage {
  position: relative;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  --ease_smoothEase: cubic-bezier(0.25, 0.1, 0.25, 1);
  --ease_appleSpring: cubic-bezier(0.32, 0.72, 0, 1);
  --ease_drawer: cubic-bezier(0.32, 0.72, 0, 1);
  --ease_snappy: cubic-bezier(0.2, 0, 0, 1);
  --mediaItemRadiusMedium: 6px;
  --mediaItemShadow: 0 8px 24px rgb(0 0 0 / 34%);
  --mediaItemShadow-Shadow: 0 1px 2px rgb(0 0 0 / 24%);
}

/* =========================================================================
 * MiniPlayerLayout.vue root container (Square & LCD)
 * ========================================================================= */
.miniplayer-root {
  position: relative;
  overflow: hidden;
  border-radius: 20px;
  background: #111;
  color: #f2f2f2;
  --text: #f2f2f2;
  --textDim: rgb(255 255 255 / 62%);
  --textFaint: rgb(255 255 255 / 38%);
  --surface-1: rgb(255 255 255 / 14%);
  --metadata-align: flex-start;
  box-shadow:
    0 24px 64px rgb(0 0 0 / 58%),
    0 0 0 1px rgb(255 255 255 / 10%);
  user-select: none;
}

.miniplayer-root--square {
  width: min(352px, 100%);
  aspect-ratio: 1 / 1;
}

.miniplayer-root--lcd {
  width: min(352px, 100%);
  height: 152px;
}

.miniplayer-root-content {
  position: relative;
  width: 100%;
  height: 100%;
  z-index: 1;
}

/* Immersive blurred artwork background behind LCD */
.miniplayer-ambient-background {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

.miniplayer-ambient-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scale(1.4);
  filter: blur(42px) saturate(185%) brightness(0.62);
}

.miniplayer-ambient-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgb(12 12 16 / 26%), rgb(10 10 14 / 46%));
}

/* Hover titlebar (MiniPlayerLayout.vue) */
.miniplayer-titlebar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 40;
  display: flex;
  justify-content: flex-end;
  padding: 6px;
  pointer-events: none;
}

.miniplayer-titlebar-buttons {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 10px;
  background: rgb(0 0 0 / 38%);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 10%);
  backdrop-filter: blur(20px) saturate(180%);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  color: #fff;
  opacity: 0;
  pointer-events: none;
  transition: opacity 180ms var(--ease_smoothEase);
}

.miniplayer-titlebar-buttons.is-visible {
  opacity: 1;
  pointer-events: auto;
}

.miniplayer-window-btn {
  width: 30px;
  height: 28px;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: rgb(255 255 255 / 74%);
  cursor: pointer;
  transition: color 130ms var(--ease_snappy);
}

.miniplayer-window-btn:hover,
.miniplayer-window-btn.on {
  color: #fff;
}

/* =========================================================================
 * MiniPlayerSquare.vue exact rules
 * ========================================================================= */
.miniplayer-square-layout {
  height: 100%;
  width: 100%;
  position: relative;
  overflow: hidden;
}

.square-artwork {
  height: 100%;
  width: 100%;
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
}

.square-artwork img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.player-controls {
  position: absolute;
  bottom: 10px;
  left: 10px;
  right: 10px;
  background-color: #00000080;
  -webkit-backdrop-filter: blur(10px) saturate(180%) contrast(80%) brightness(120%);
  backdrop-filter: blur(10px) saturate(180%) contrast(80%) brightness(120%);
  border-radius: 12px;
  box-shadow:
    var(--mediaItemShadow),
    var(--mediaItemShadow-Shadow);
  z-index: 2;
}

.position-relative {
  position: relative;
}

.collapse-button {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 3;
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 50px;
  background: transparent;
  color: #fff;
  opacity: 0.82;
  cursor: pointer;
  transition:
    opacity 140ms var(--ease_smoothEase),
    transform 140ms var(--ease_appleSpring);
}

.collapse-button:hover {
  opacity: 1;
}

.collapse-button:active {
  transform: scale(0.92);
}

.mini-lyrics {
  position: absolute;
  left: 0;
  bottom: 0%;
  right: 0;
  display: flex;
  pointer-events: none;
  padding: 12px;
  z-index: 1;
  transition:
    bottom 0.28s var(--ease_smoothEase),
    opacity 0.28s var(--ease_smoothEase);
}

.mini-lyrics.mini-lyrics-top {
  bottom: var(--square-controls-top, 140px);
}

.lyric-box {
  position: relative;
  width: 100%;
  -webkit-backdrop-filter: blur(10px) saturate(180%) contrast(80%) brightness(120%);
  backdrop-filter: blur(10px) saturate(180%) contrast(80%) brightness(120%);
  box-shadow:
    var(--mediaItemShadow),
    var(--mediaItemShadow-Shadow);
  background: #0000006b;
  border-radius: 10px;
  pointer-events: auto;
  cursor: pointer;
}

.single-line-container {
  position: relative;
  text-align: center;
}

.single-line-lyric {
  margin: 0;
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.3;
  padding: 10px;
  white-space: normal;
  overflow-wrap: anywhere;
  animation: lyricIn 0.45s var(--ease_smoothEase) forwards;
}

@keyframes lyricIn {
  0% {
    opacity: 0;
    transform: translateY(2px) scale(0.94);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.simple_fade-enter-active,
.simple_fade-leave-active {
  transition: opacity 0.35s ease;
}

.simple_fade-enter-from,
.simple_fade-leave-to {
  opacity: 0;
}

.lyric-drawer-enter-active,
.lyric-drawer-leave-active {
  transition:
    opacity 240ms var(--ease_smoothEase),
    transform 300ms var(--ease_drawer);
}

.lyric-drawer-enter-from,
.lyric-drawer-leave-to {
  opacity: 0;
  transform: translateY(12px);
}

/* =========================================================================
 * MiniPlayerLCD.vue + MiniPlayerControls.vue exact rules
 * ========================================================================= */
.lcd-miniplayer {
  position: relative;
  height: 100%;
  width: 100%;
  overflow: hidden;
}

.miniplayer-controls {
  overflow: visible;
}

.controls-wrapper {
  display: grid;
  grid-template-rows: 1fr;
  transition: grid-template-rows 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.controls-wrapper.collapsed {
  grid-template-rows: 0fr;
}

.controls-collapsible {
  overflow: hidden;
  min-height: 0;
}

.metadata-container {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 12px 12px 4px;
  gap: 4px;
}

.lcd-metadata-layout {
  gap: 8px;
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  margin-bottom: 6px;
}

.small-metadata-layout {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 8px;
  padding-right: 22px;
}

.artwork {
  width: 60px;
  height: 60px;
  transition: filter 0.2s ease-in-out;
  overflow: hidden;
  flex-shrink: 0;
  border-radius: var(--mediaItemRadiusMedium, 6px);
  cursor: pointer;
}

.artwork:hover {
  filter: brightness(0.82);
}

.artwork-media {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.split-metadata {
  flex: 1;
  width: 100%;
  overflow: hidden;
  min-width: 0;
}

/* MiniPlayerMetadata.vue */
.c-metadata.metadata-small {
  max-width: unset;
  display: grid;
  grid-template-columns: 1fr;
  align-items: center;
  overflow: hidden;
  min-width: 0;
}

.metadata-text {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  overflow: hidden;
  min-width: 0;
}

.song-name {
  font-size: 12px;
  font-weight: 500;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding-left: 1px;
  padding-bottom: 1px;
  max-width: 100%;
}

.release-info {
  font-size: 11px;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  opacity: 0.7;
  padding-left: 1px;
  max-width: 100%;
}

.miniplayer-visualizer {
  display: inline-flex;
  align-items: flex-end;
  justify-content: center;
  width: 16.8px;
  height: 14px;
  flex-shrink: 0;
  margin-right: 6px;
}

.miniplayer-visualizer-canvas {
  width: 100%;
  height: 100%;
  display: block;
}

/* AMProgressWidget + ProgressBar.vue */
.am-progress-widget {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.am-progress {
  width: 100%;
  flex: 1;
  min-width: 0;
}

.am-duration,
.am-currenttime {
  font-weight: 600;
  opacity: 0.8;
  font-size: 12px;
  color: #fff;
  font-variant-numeric: tabular-nums;
  width: 40px;
  text-align: center;
}

.am-duration.clickable {
  cursor: pointer;
}

.am-duration.clickable:hover {
  opacity: 1;
}

.progress-bar {
  position: relative;
  width: 100%;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  touch-action: none;
  --bar-height: 6px;
}

.progress-bar:hover,
.progress-bar.is-dragging {
  --bar-height: 12px;
}

.progress-bar.is-dragging {
  --bar-height: 16px;
}

.progress-bar-content {
  border-radius: 999px;
  overflow: hidden;
  width: 100%;
  height: var(--bar-height);
  background-color: var(--surface-1);
  position: relative;
  transition: height 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.progress-background {
  position: absolute;
  inset: 0;
  background-color: var(--surface-1);
  opacity: 0.5;
  pointer-events: none;
}

.progress-current {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
  width: 100%;
  background-color: #fff;
  transform: translateX(calc(var(--progress-frac, 0) * 100% - 100%));
  transform-origin: left;
  z-index: 1;
  border-radius: 999px;
  pointer-events: none;
  box-shadow: 0 0 10px rgb(255 255 255 / 40%);
}

.progress-cursor {
  position: absolute;
  top: 50%;
  left: calc(var(--progress-cursor, 0) * 100%);
  width: 4px;
  height: 16px;
  background-color: #fff;
  transform: translate(-50%, -50%) scaleY(0.5);
  pointer-events: none;
  transition: opacity 0.2s ease, transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
  z-index: 2;
  border-radius: 999px;
  opacity: 0;
  box-shadow: 0 2px 4px rgb(0 0 0 / 30%);
}

.progress-cursor.is-visible {
  opacity: 1;
  transform: translate(-50%, -50%) scaleY(1);
}

.progress-bar.is-dragging .progress-cursor {
  transform: translate(-50%, -50%) scale(1.4);
  opacity: 1;
}

/* Controls row */
.controls-items {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  padding: 0 8px 6px;
}

.start-buttons {
  display: flex;
  flex-direction: row;
  justify-content: flex-start;
  align-items: center;
  width: 100%;
}

.center-buttons {
  display: flex;
  flex-direction: row;
  justify-content: center;
  align-items: center;
}

.am-playback-actions {
  display: flex;
  align-items: center;
}

.end-buttons {
  display: flex;
  flex-direction: row;
  justify-content: flex-end;
  align-items: center;
  width: 100%;
}

/* MiniPlayerButton.vue (ChromeButton 38 × 30) */
.chrome-button {
  all: unset;
  position: relative;
  width: 34px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 50px;
  color: #fff;
  cursor: pointer;
  transition:
    transform 140ms var(--ease_appleSpring),
    background-color 140ms var(--ease_smoothEase);
}

.chrome-button-content {
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0.8;
  transition: opacity 140ms var(--ease_smoothEase);
}

.chrome-button:hover .chrome-button-content {
  opacity: 1;
}

.chrome-button:active {
  transform: scale(0.92);
}

.chrome-button.active {
  background-color: rgb(255 255 255 / 12%);
}

.chrome-button.active .chrome-button-content {
  opacity: 1;
  color: var(--musicKeyColor);
}

/* PlayerTransport override in MiniPlayerControls (32×32 transparent buttons) */
.ctl {
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: #fff;
  opacity: 0.8;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition:
    opacity 0.2s ease-in-out,
    transform 0.2s ease-in-out,
    color 0.2s ease-in-out;
}

.ctl:hover {
  opacity: 1;
}

.ctl:active {
  transform: scale(0.92);
}

.ctl.on {
  opacity: 1;
  color: var(--musicKeyColor);
}

/* Inline popups inside MiniPlayerControls */
.volume-popup-wrapper,
.overflow-wrapper {
  position: relative;
  display: inline-flex;
}

.inline-volume-pill {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 999px;
  background: rgb(20 20 24 / 92%);
  backdrop-filter: blur(20px) saturate(180%);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 12%), 0 10px 28px rgb(0 0 0 / 42%);
}

.inline-volume-range {
  width: 90px;
  height: 4px;
  accent-color: #fff;
  cursor: pointer;
}

.inline-volume-pct {
  font-size: 10.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: rgb(255 255 255 / 80%);
}

.inline-overflow-menu {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 0;
  z-index: 30;
  width: 170px;
  padding: 5px;
  border-radius: 10px;
  background: rgb(28 28 30 / 94%);
  backdrop-filter: blur(20px) saturate(180%);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 10%), 0 16px 36px rgb(0 0 0 / 44%);
  color: #f5f5f5;
}

.mp-menu-title {
  margin: 0;
  padding: 4px 8px 3px;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: rgb(255 255 255 / 42%);
}

.mp-menu-item {
  display: block;
  width: 100%;
  padding: 5px 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #f5f5f5;
  font-size: 12px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
}

.mp-menu-item:hover {
  background: rgb(255 255 255 / 10%);
}

.mp-menu-sep {
  height: 1px;
  margin: 4px 6px;
  background: rgb(255 255 255 / 10%);
}

/* =========================================================================
 * MiniPlayerIsland.vue + NovaIslandPlayer.vue exact rules
 * ========================================================================= */
.miniplayer-island-host {
  position: relative;
  width: 100%;
  min-height: 260px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24px;
}

.nova-floating-island-wrapper {
  position: relative;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 100%;
  user-select: none;
  z-index: 20;
}

.nova-player-pill {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  box-sizing: border-box;
  height: 44px;
  min-width: 0;
  max-width: 100%;
  border-radius: 9999px;
  background: rgba(24, 24, 32, 0.86);
  backdrop-filter: blur(28px) saturate(180%);
  -webkit-backdrop-filter: blur(28px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow:
    0 16px 44px -8px rgba(0, 0, 0, 0.65),
    0 0 0 1px rgba(255, 255, 255, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.18);
  overflow: hidden;
  isolation: isolate;
  will-change: width;
  transition:
    width 380ms cubic-bezier(0.32, 0.72, 0, 1),
    padding 380ms cubic-bezier(0.32, 0.72, 0, 1),
    gap 380ms cubic-bezier(0.32, 0.72, 0, 1),
    box-shadow 300ms ease,
    border-color 220ms ease;
}

.nova-player-pill.pill--dot {
  width: 44px;
  padding: 0 5px;
  gap: 0;
  cursor: pointer;
}

.nova-player-pill.pill--compact {
  width: 248px;
  padding: 0 8px 0 6px;
  gap: 8px;
  cursor: pointer;
}

.nova-player-pill.pill--expanded {
  width: 560px;
  padding: 0 12px 0 8px;
  gap: 10px;
}

.nova-ambient {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  opacity: 0.45;
  border-radius: inherit;
  background: radial-gradient(ellipse 60% 80% at 50% 50%, color-mix(in srgb, var(--musicKeyColor) 36%, transparent), transparent 75%);
}

.nova-artwork-badge {
  position: relative;
  z-index: 1;
  overflow: hidden;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
  transition:
    width 380ms cubic-bezier(0.32, 0.72, 0, 1),
    height 380ms cubic-bezier(0.32, 0.72, 0, 1),
    flex-basis 380ms cubic-bezier(0.32, 0.72, 0, 1),
    border-radius 380ms cubic-bezier(0.32, 0.72, 0, 1),
    transform 160ms ease;
}

.nova-artwork-badge:hover { transform: scale(1.06); }
.nova-artwork-badge img { width: 100%; height: 100%; object-fit: cover; display: block; }

.nova-player-pill.pill--expanded .nova-artwork-badge,
.nova-player-pill.pill--compact .nova-artwork-badge {
  width: 30px;
  height: 30px;
  flex: 0 0 30px;
  border-radius: 8px;
}

.nova-player-pill.pill--dot .nova-artwork-badge {
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  border-radius: 50%;
}

.nova-player-pill.pill--dot.is-playing .nova-artwork-badge img {
  animation: dot-vinyl-spin 14s linear infinite;
}

@keyframes dot-vinyl-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.nova-artwork-overlay {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgba(0, 0, 0, 0.45);
  color: #fff;
  opacity: 0;
  transition: opacity 160ms ease;
}

.nova-artwork-badge:hover .nova-artwork-overlay { opacity: 1; }

.nova-meta {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  overflow: hidden;
  cursor: pointer;
  transition:
    flex-basis 380ms cubic-bezier(0.32, 0.72, 0, 1),
    max-width 380ms cubic-bezier(0.32, 0.72, 0, 1),
    opacity 220ms ease;
}

.nova-player-pill.pill--dot .nova-meta {
  flex: 0 1 0px;
  min-width: 0;
  max-width: 0;
  opacity: 0;
  pointer-events: none;
}

.nova-player-pill.pill--compact .nova-meta { flex: 1 1 165px; min-width: 0; max-width: 165px; opacity: 1; }
.nova-player-pill.pill--compact .nova-meta .nova-artist { max-height: 0; opacity: 0; margin-top: 0; }
.nova-player-pill.pill--expanded .nova-meta { flex: 0 1 126px; min-width: 0; max-width: 126px; opacity: 1; }
.nova-player-pill.pill--expanded .nova-meta .nova-artist { max-height: 18px; opacity: 1; margin-top: 1px; }

.nova-title {
  display: inline-flex;
  align-items: center;
  font-size: 12px;
  font-weight: 600;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
}

.nova-title-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nova-artist {
  font-size: 10.5px;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.65);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: max-height 280ms cubic-bezier(0.32, 0.72, 0, 1), opacity 200ms ease, margin-top 280ms ease;
}

.nova-scrubber {
  position: relative;
  z-index: 1;
  display: flex;
  flex: 0 1 0px;
  min-width: 0;
  height: 16px;
  align-items: center;
  gap: 7px;
  overflow: hidden;
  transition:
    flex-grow 380ms cubic-bezier(0.32, 0.72, 0, 1),
    max-width 380ms cubic-bezier(0.32, 0.72, 0, 1),
    opacity 200ms ease,
    gap 300ms ease;
}

.nova-player-pill.pill--expanded .nova-scrubber { flex: 1 1 auto; max-width: 210px; opacity: 1; }
.nova-player-pill:not(.pill--expanded) .nova-scrubber { flex: 0 1 0px; max-width: 0; opacity: 0; pointer-events: none; gap: 0; }

.nova-scrubber-time { flex: 0 0 auto; font-size: 10px; font-weight: 500; font-variant-numeric: tabular-nums; color: rgba(255, 255, 255, 0.6); }
.nova-scrubber-time--right { text-align: right; }

.nova-scrubber-track {
  position: relative;
  flex: 1;
  min-width: 36px;
  height: 3px;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.24);
  overflow: hidden;
  cursor: pointer;
  touch-action: none;
  transition: height 140ms ease;
}

.nova-scrubber-track::before { content: ''; position: absolute; inset: -8px 0; }
.nova-scrubber:hover .nova-scrubber-track,
.nova-player-pill.is-scrubbing .nova-scrubber-track { height: 5px; }
.nova-scrubber-fill { width: 100%; height: 100%; background: #fff; border-radius: 9999px; transform-origin: left center; }

.nova-transport {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  overflow: hidden;
  max-width: 100px;
  opacity: 1;
  transition:
    max-width 340ms cubic-bezier(0.32, 0.72, 0, 1),
    opacity 200ms ease,
    gap 300ms ease;
}
.nova-transport .nova-btn--prev,
.nova-transport .nova-btn--next {
  max-width: 26px;
  opacity: 1;
  overflow: hidden;
  transition:
    max-width 300ms cubic-bezier(0.32, 0.72, 0, 1),
    opacity 180ms ease,
    background 140ms ease,
    color 140ms ease,
    transform 120ms ease;
}
.nova-player-pill.pill--compact .nova-transport .nova-btn--prev,
.nova-player-pill.pill--compact .nova-transport .nova-btn--next {
  max-width: 0;
  opacity: 0;
  pointer-events: none;
}
.nova-player-pill.pill--dot .nova-transport {
  max-width: 0;
  opacity: 0;
  pointer-events: none;
  gap: 0;
}
.nova-player-pill.pill--compact .nova-btn--play { width: 28px; height: 28px; }
.nova-player-pill.pill--expanded .nova-transport { gap: 3px; }

.nova-actions {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  overflow: hidden;
  transition:
    max-width 360ms cubic-bezier(0.32, 0.72, 0, 1),
    opacity 200ms ease,
    gap 300ms ease;
}
.nova-player-pill.pill--expanded .nova-actions { gap: 2px; max-width: 180px; opacity: 1; }
.nova-player-pill:not(.pill--expanded) .nova-actions { max-width: 0; opacity: 0; pointer-events: none; gap: 0; }
.nova-action-group { display: flex; align-items: center; gap: 2px; }

.nova-btn {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.72);
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease, transform 120ms ease;
}

.nova-btn:hover { color: #fff; background: rgba(255, 255, 255, 0.08); }
.nova-btn:active { transform: scale(0.92); }
.nova-btn--primary { width: 28px; height: 28px; background: rgba(255, 255, 255, 0.12); color: #fff; }
.nova-btn--primary:hover { background: rgba(255, 255, 255, 0.22); }
.nova-btn.on { color: #fff; background: rgba(255, 255, 255, 0.16); }

.nova-volume-popover {
  position: absolute;
  top: calc(100% + 8px);
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 14px 6px 8px;
  border-radius: 9999px;
  background: rgba(24, 24, 32, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 18px 44px -10px rgba(0, 0, 0, 0.72);
}

.nova-volume-range { width: 110px; height: 4px; accent-color: #fff; cursor: pointer; }

.island-popup {
  position: absolute;
  top: calc(100% + 10px);
  width: min(390px, 100%);
  height: 210px;
  border-radius: 20px;
  background: rgba(24, 24, 32, 0.94);
  backdrop-filter: blur(44px) saturate(160%);
  -webkit-backdrop-filter: blur(44px) saturate(160%);
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow:
    0 24px 64px -12px rgba(0, 0, 0, 0.7),
    inset 0 1px 0 rgba(255, 255, 255, 0.16);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  z-index: 30;
}

.island-popup-head,
.island-search-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.island-popup-tabs { display: flex; gap: 6px; }
.island-popup-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 10px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.7);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}
.island-popup-tab.on { color: #fff; background: rgba(255, 255, 255, 0.14); }
.island-popup-close {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.6);
  cursor: pointer;
}
.island-popup-close:hover { color: #fff; background: rgba(255, 255, 255, 0.1); }
.island-popup-body { flex: 1; min-height: 0; overflow: hidden; display: flex; flex-direction: column; }

.island-search-input-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 0 10px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.island-search-icon { color: rgba(255, 255, 255, 0.5); display: grid; place-items: center; }
.island-search-input { flex: 1; min-width: 0; border: none; background: transparent; outline: none; color: #fff; font-size: 12.5px; }
.island-search-input::placeholder { color: rgba(255, 255, 255, 0.45); }
.island-search-clear { display: grid; place-items: center; width: 18px; height: 18px; border-radius: 50%; border: none; background: rgba(255, 255, 255, 0.12); color: rgba(255, 255, 255, 0.7); cursor: pointer; }
.island-search-body { flex: 1; min-height: 0; overflow-y: auto; padding: 6px 8px 10px; display: flex; flex-direction: column; gap: 4px; }
.island-search-label { padding: 2px 6px; font-size: 10.5px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: rgba(255, 255, 255, 0.5); }
.island-search-songs { display: flex; flex-direction: column; gap: 2px; }
.island-search-row { display: flex; align-items: center; gap: 10px; padding: 5px 8px; border-radius: 8px; cursor: pointer; transition: background 120ms ease; }
.island-search-row:hover, .island-search-row.is-current { background: rgba(255, 255, 255, 0.08); }
.island-search-row-art { position: relative; width: 28px; height: 28px; border-radius: 6px; overflow: hidden; flex: 0 0 28px; }
.island-search-row-art img { width: 100%; height: 100%; object-fit: cover; }
.island-search-row-hover-play { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(0, 0, 0, 0.5); color: #fff; opacity: 0; transition: opacity 120ms ease; }
.island-search-row:hover .island-search-row-hover-play { opacity: 1; }
.island-search-row-meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.island-search-row-title { font-size: 12px; font-weight: 500; color: #fff; }
.island-search-row-subtitle { font-size: 10.5px; color: rgba(255, 255, 255, 0.6); }
.island-search-row-duration { font-size: 10.5px; color: rgba(255, 255, 255, 0.45); font-variant-numeric: tabular-nums; }
.island-now-tag { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--musicKeyColor); }
.island-lyrics-body { flex: 1; min-height: 0; overflow-y: auto; padding: 10px 12px 14px; display: flex; flex-direction: column; gap: 4px; }
.island-lyrics-status { margin: auto; font-size: 12px; color: rgba(255, 255, 255, 0.5); }
.island-lyric-row { border: none; background: transparent; padding: 4px 8px; border-radius: 8px; text-align: left; font-size: 13px; font-weight: 600; line-height: 1.35; color: rgba(255, 255, 255, 0.5); cursor: pointer; }
.island-lyric-row.is-active { color: #fff; background: rgba(255, 255, 255, 0.08); }
.island-lyric-row.is-past { color: rgba(255, 255, 255, 0.35); }
.text-truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.island-popup-enter-active,
.island-popup-leave-active {
  transition:
    opacity 220ms cubic-bezier(0.32, 0.72, 0, 1),
    transform 260ms cubic-bezier(0.32, 0.72, 0, 1);
  transform-origin: top center;
}

.island-popup-enter-from,
.island-popup-leave-to {
  opacity: 0;
  transform: scale(0.96) translateY(-8px);
}

.island-mode-bar {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px;
  border-radius: 9999px;
  background: rgb(255 255 255 / 6%);
  border: 1px solid rgb(255 255 255 / 10%);
}

.island-mode-chip {
  border: 0;
  border-radius: 9999px;
  padding: 4px 12px;
  font-size: 11px;
  font-weight: 600;
  background: transparent;
  color: rgb(255 255 255 / 64%);
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;
}

.island-mode-chip:hover {
  color: #fff;
}

.island-mode-chip.active {
  background: #fff;
  color: #111114;
}

@media (max-width: 640px) {
  .nova-player-pill.pill--expanded {
    gap: 6px;
    padding: 0 8px 0 6px;
  }
  .nova-player-pill.pill--expanded .nova-scrubber-time {
    display: none;
  }
  .nova-player-pill.pill--expanded .nova-meta {
    min-width: 56px;
    max-width: 88px;
  }
}
</style>
