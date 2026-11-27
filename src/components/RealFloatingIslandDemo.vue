<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import {
  PhArrowsOut,
  PhChatTeardropText,
  PhGear,
  PhList,
  PhMagnifyingGlass,
  PhPause,
  PhPlay,
  PhSkipBack,
  PhSkipForward,
  PhSpeakerHigh,
  PhSpeakerLow,
  PhSpeakerSimpleSlash,
  PhX,
} from '@phosphor-icons/vue';
import GlassSelect from '@/components/GlassSelect.vue';
import { MINT_TRACKS, useAmbientArt, type MintTrack } from '@/composables/useAmbientArt';
import { useSyncedLyrics } from '@/composables/useSyncedLyrics';

/**
 * 1:1 port of Mint's real Floating Island (`web/src/components/player/NovaIslandPlayer.vue`)
 * paired with a compact Settings button that morphs into a floating window exposing all
 * real Floating Island settings (`web/src/floating-island/FloatingIslandSettings.vue`).
 */
type IslandCompactMode = 'dot' | 'compact' | 'expanded';
type IslandSkin = 'mint' | 'editorial' | 'apple';
type IslandMaterial = 'auto' | 'frosted' | 'dark';
type IslandBehavior = 'visible' | 'collapse' | 'edge' | 'top-edge';
type IslandAnchor =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

const { activeTrack, setActiveTrack } = useAmbientArt();
const { lines: syncedLyrics, status: lyricsStatus } = useSyncedLyrics(activeTrack);

const settingsOpen = ref(false);

const islandSettings = reactive({
  skin: 'mint' as IslandSkin,
  material: 'dark' as IslandMaterial,
  behavior: 'collapse' as IslandBehavior,
  collapseTo: 'dot' as 'dot' | 'compact',
  delay: '3' as '1' | '3' | '5' | '10',
  anchor: 'top-center' as IslandAnchor,
  clickThrough: false,
  dragEnabled: true,
  alwaysOnTop: true,
  snap: true,
  remember: true,
  smooth: true,
});

const skinOptions: { id: IslandSkin; label: string }[] = [
  { id: 'mint', label: 'Mint Classic' },
  { id: 'editorial', label: 'Editorial Studio' },
  { id: 'apple', label: 'Apple Dynamic' },
];

const materialOptions: { id: IslandMaterial; label: string }[] = [
  { id: 'auto', label: 'Match skin' },
  { id: 'frosted', label: 'Frosted glass' },
  { id: 'dark', label: 'Dark glass' },
];

const behaviorOptions: { id: IslandBehavior; label: string }[] = [
  { id: 'visible', label: 'Always visible' },
  { id: 'collapse', label: 'Automatically collapse' },
  { id: 'edge', label: 'Hide to screen edge' },
  { id: 'top-edge', label: 'Auto-hide upward like taskbar' },
];

const collapseToOptions: { id: 'dot' | 'compact'; label: string }[] = [
  { id: 'dot', label: 'Circular' },
  { id: 'compact', label: 'Compact' },
];

const delayOptions: { id: '1' | '3' | '5' | '10'; label: string }[] = [
  { id: '1', label: '1 second' },
  { id: '3', label: '3 seconds' },
  { id: '5', label: '5 seconds' },
  { id: '10', label: '10 seconds' },
];

const anchorOptions: { id: IslandAnchor; label: string }[] = [
  { id: 'top-left', label: 'Top Left' },
  { id: 'top-center', label: 'Top Center' },
  { id: 'top-right', label: 'Top Right' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'bottom-center', label: 'Bottom Center' },
  { id: 'bottom-right', label: 'Bottom Right' },
];

const behaviorSwitches: {
  key: 'clickThrough' | 'dragEnabled' | 'alwaysOnTop' | 'snap' | 'remember' | 'smooth';
  label: string;
}[] = [
  { key: 'clickThrough', label: 'Allow click-through when inactive' },
  { key: 'dragEnabled', label: 'Allow dragging to move the island' },
  { key: 'alwaysOnTop', label: 'Always on top' },
  { key: 'snap', label: 'Snap to screen edges' },
  { key: 'remember', label: 'Remember last position' },
  { key: 'smooth', label: 'Enable smooth transitions' },
];

const resolvedMaterial = computed<'frosted' | 'dark'>(() => {
  if (islandSettings.material === 'frosted' || islandSettings.material === 'dark') {
    return islandSettings.material;
  }
  return islandSettings.skin === 'mint' ? 'frosted' : 'dark';
});

const isBottomAnchor = computed(() => islandSettings.anchor.startsWith('bottom-'));
const isLeftAnchor = computed(() => islandSettings.anchor.endsWith('-left'));
const isRightAnchor = computed(() => islandSettings.anchor.endsWith('-right'));

const stageAnchorClasses = computed(() => {
  const vertical = isBottomAnchor.value ? 'justify-end' : 'justify-start';
  const horizontal = isLeftAnchor.value
    ? 'items-start'
    : isRightAnchor.value
      ? 'items-end'
      : 'items-center';
  return `${vertical} ${horizontal}`;
});

const idleMode = ref<IslandCompactMode>('compact');
const isHovered = ref(false);
const activeModal = ref<'none' | 'queue' | 'lyrics' | 'search'>('none');
const volumeOpen = ref(false);
const isPlaying = ref(true);
const volume = ref(0.78);
const previousVolume = ref(0.78);
const positionMs = ref(activeTrack.value.defaultPositionMs);
const isScrubbing = ref(false);
const scrubDragPositionMs = ref(0);
const searchQuery = ref('');

const islandRoot = ref<HTMLElement | null>(null);
const scrubberTrackRef = ref<HTMLElement | null>(null);
const searchInputRef = ref<HTMLInputElement | null>(null);

let leaveTimer: ReturnType<typeof setTimeout> | null = null;
let autoDotTimer: ReturnType<typeof setTimeout> | null = null;
let tickTimer: ReturnType<typeof setInterval> | null = null;
let cleanupScrubListeners: (() => void) | null = null;

const effectiveMode = computed<IslandCompactMode>(() => {
  if (
    activeModal.value !== 'none' ||
    isScrubbing.value ||
    volumeOpen.value ||
    isHovered.value ||
    islandSettings.behavior === 'visible'
  ) {
    return 'expanded';
  }
  return idleMode.value;
});

const displayPositionMs = computed(() =>
  isScrubbing.value ? scrubDragPositionMs.value : positionMs.value,
);

const progressPercent = computed(() => {
  const dur = activeTrack.value.durationMs || 1;
  return Math.min(100, Math.max(0, (displayPositionMs.value / dur) * 100));
});

const volumePercent = computed(() => Math.round(volume.value * 100));

const currentTrackIndex = computed(() =>
  Math.max(0, MINT_TRACKS.findIndex((t) => t.id === activeTrack.value.id)),
);

const searchSongs = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return MINT_TRACKS;
  return MINT_TRACKS.filter(
    (t) =>
      t.title.toLowerCase().includes(q) ||
      t.artist.toLowerCase().includes(q) ||
      t.album.toLowerCase().includes(q) ||
      t.provider.toLowerCase().includes(q),
  );
});

const sungLyrics = computed(() => syncedLyrics.value.filter((l) => l.text.trim().length > 0));

const activeLyricIndex = computed(() => {
  const list = sungLyrics.value;
  let active = 0;
  for (let i = 0; i < list.length; i++) {
    if (displayPositionMs.value >= list[i]!.startMs) active = i;
    else break;
  }
  return active;
});

watch(
  () => activeTrack.value.id,
  () => {
    positionMs.value = activeTrack.value.defaultPositionMs;
  },
);

watch(
  () => [islandSettings.collapseTo, islandSettings.behavior, islandSettings.delay],
  () => {
    if (islandSettings.behavior !== 'visible') {
      scheduleAutoCollapse();
    }
  },
);

function timeLabel(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`;
}

function scheduleAutoCollapse(): void {
  if (autoDotTimer) clearTimeout(autoDotTimer);
  if (islandSettings.behavior === 'visible') return;
  const delayMs = Number(islandSettings.delay) * 1000;
  autoDotTimer = setTimeout(() => {
    if (!isHovered.value && activeModal.value === 'none' && !isScrubbing.value && !volumeOpen.value) {
      idleMode.value = islandSettings.collapseTo;
    }
  }, delayMs);
}

function expandIsland(): void {
  if (leaveTimer) {
    clearTimeout(leaveTimer);
    leaveTimer = null;
  }
  if (autoDotTimer) {
    clearTimeout(autoDotTimer);
    autoDotTimer = null;
  }
  isHovered.value = true;
}

function onPlayerHover(): void {
  expandIsland();
}

function onPlayerLeave(): void {
  if (activeModal.value !== 'none' || isScrubbing.value || volumeOpen.value) return;
  if (islandSettings.behavior === 'visible') {
    isHovered.value = false;
    return;
  }
  if (leaveTimer) clearTimeout(leaveTimer);
  leaveTimer = setTimeout(() => {
    isHovered.value = false;
    leaveTimer = null;
    idleMode.value = 'compact';
    scheduleAutoCollapse();
  }, 140);
}

function cycleMode(): void {
  if (autoDotTimer) {
    clearTimeout(autoDotTimer);
    autoDotTimer = null;
  }
  if (effectiveMode.value === 'expanded') {
    idleMode.value = 'compact';
    isHovered.value = false;
    scheduleAutoCollapse();
  } else if (effectiveMode.value === 'compact') {
    idleMode.value = 'dot';
    isHovered.value = false;
  } else {
    idleMode.value = 'expanded';
    expandIsland();
  }
}

function onArtworkClick(): void {
  if (effectiveMode.value === 'dot') {
    idleMode.value = 'compact';
    isHovered.value = false;
    scheduleAutoCollapse();
    return;
  }
  expandIsland();
}

function onMetaClick(): void {
  if (effectiveMode.value === 'compact') {
    expandIsland();
  }
}

function settleIdle(): void {
  if (leaveTimer) clearTimeout(leaveTimer);
  if (autoDotTimer) clearTimeout(autoDotTimer);
  activeModal.value = 'none';
  volumeOpen.value = false;
  settingsOpen.value = false;
  isHovered.value = false;
  if (islandSettings.behavior !== 'visible') {
    idleMode.value = islandSettings.collapseTo;
  }
}

function playSong(item: MintTrack): void {
  setActiveTrack(item.id);
  positionMs.value = item.defaultPositionMs;
  isPlaying.value = true;
}

function nextTrack(): void {
  const next = MINT_TRACKS[(currentTrackIndex.value + 1) % MINT_TRACKS.length]!;
  playSong(next);
}

function prevTrack(): void {
  if (positionMs.value > 6000) {
    positionMs.value = 0;
    return;
  }
  const prevIdx = (currentTrackIndex.value - 1 + MINT_TRACKS.length) % MINT_TRACKS.length;
  playSong(MINT_TRACKS[prevIdx]!);
}

function togglePlayPause(): void {
  isPlaying.value = !isPlaying.value;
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

async function toggleModal(modal: 'queue' | 'lyrics' | 'search'): Promise<void> {
  volumeOpen.value = false;
  if (activeModal.value === modal) {
    activeModal.value = 'none';
  } else {
    activeModal.value = modal;
    if (modal === 'search') {
      await nextTick();
      searchInputRef.value?.focus();
    }
  }
}

function closeModal(): void {
  activeModal.value = 'none';
  if (!isHovered.value) {
    onPlayerLeave();
  }
}

function calculateScrubPosition(clientX: number): number {
  const el = scrubberTrackRef.value;
  if (!el || !activeTrack.value.durationMs) return positionMs.value;
  const rect = el.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
  return Math.round(ratio * activeTrack.value.durationMs);
}

function onScrubPointerDown(event: PointerEvent): void {
  cleanupScrubListeners?.();
  isScrubbing.value = true;
  scrubDragPositionMs.value = calculateScrubPosition(event.clientX);

  const onPointerMove = (e: PointerEvent) => {
    if (!isScrubbing.value) return;
    scrubDragPositionMs.value = calculateScrubPosition(e.clientX);
  };

  const cleanup = () => {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    if (cleanupScrubListeners === cleanup) cleanupScrubListeners = null;
  };

  const onUp = (e: PointerEvent) => {
    if (!isScrubbing.value) {
      cleanup();
      return;
    }
    const finalPos = calculateScrubPosition(e.clientX);
    isScrubbing.value = false;
    positionMs.value = finalPos;
    cleanup();
    if (!isHovered.value) onPlayerLeave();
  };

  const onPointerUp = onUp;
  cleanupScrubListeners = cleanup;
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
}

function onStageKeyDown(event: KeyboardEvent): void {
  const tag = (event.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT') {
    if (event.key === 'Escape') {
      closeModal();
      (event.target as HTMLInputElement).blur();
    }
    return;
  }
  if (event.key === 'Escape') {
    if (settingsOpen.value) settingsOpen.value = false;
    else if (activeModal.value !== 'none') closeModal();
    else settleIdle();
  } else if (event.code === 'Space') {
    event.preventDefault();
    togglePlayPause();
  }
}

onMounted(() => {
  scheduleAutoCollapse();
  tickTimer = setInterval(() => {
    if (!isPlaying.value || isScrubbing.value) return;
    const nextPos = positionMs.value + 250;
    if (nextPos >= activeTrack.value.durationMs) {
      nextTrack();
    } else {
      positionMs.value = nextPos;
    }
  }, 250);
});

onBeforeUnmount(() => {
  if (leaveTimer) clearTimeout(leaveTimer);
  if (autoDotTimer) clearTimeout(autoDotTimer);
  if (tickTimer) clearInterval(tickTimer);
  cleanupScrubListeners?.();
});
</script>

<template>
  <div class="mx-auto max-w-[1040px]">
    <div class="mb-7 max-w-[600px]">
      <p class="font-mono text-xs text-accent-text">Floating Island</p>
      <h2 class="hero-text-shadow mt-2 text-3xl font-semibold tracking-[-0.03em] text-fg sm:text-4xl">
        Always within reach, never in the way.
      </h2>
    </div>

    <!-- Uncluttered Supaste-style clear glass sandbox hosting Mint's exact NovaIslandPlayer -->
    <div
      tabindex="0"
      aria-label="Interactive Dynamic Floating Island sandbox"
      class="supaste-glass-pane clear-glass-stage relative flex min-h-[clamp(420px,58vh,560px)] flex-col overflow-hidden rounded-[28px] p-4 outline-none focus-visible:ring-2 focus-visible:ring-white/30 sm:p-7 lg:p-8"
      :class="stageAnchorClasses"
      @click.self="settleIdle"
      @keydown="onStageKeyDown"
    >
      <div
        class="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-white/[0.08] to-transparent"
        aria-hidden="true"
      />

      <!-- Exact NovaIslandPlayer.vue DOM & CSS -->
      <div
        ref="islandRoot"
        class="nova-floating-island-wrapper"
        :class="[
          isBottomAnchor ? 'pos-bottom' : 'pos-top',
          {
            'align-left': isLeftAnchor,
            'align-right': isRightAnchor,
            'skin-apple': islandSettings.skin === 'apple',
            'skin-editorial': islandSettings.skin === 'editorial',
            'material-frosted': resolvedMaterial === 'frosted',
            'material-dark': resolvedMaterial === 'dark',
            'no-smooth': !islandSettings.smooth,
            'mode-dot': effectiveMode === 'dot',
            'mode-compact': effectiveMode === 'compact',
            'mode-expanded': effectiveMode === 'expanded',
            'has-modal': activeModal !== 'none',
            'has-song': true,
          },
        ]"
        @mouseenter="onPlayerHover"
        @mouseleave="onPlayerLeave"
        @click.stop
      >
        <!-- FLOATING POPUP: Search / Queue / Lyrics (exact Mint .island-popup) -->
        <Transition name="island-popup">
          <div
            v-if="activeModal !== 'none'"
            class="island-popup"
            :class="activeModal === 'search' ? 'island-popup--search' : 'island-popup--queue'"
          >
            <template v-if="activeModal === 'search'">
              <header class="island-search-head">
                <div class="island-search-input-wrap">
                  <span class="island-search-icon">
                    <PhMagnifyingGlass :size="15" />
                  </span>
                  <input
                    ref="searchInputRef"
                    v-model="searchQuery"
                    class="island-search-input"
                    type="text"
                    placeholder="Search..."
                    @keydown.escape.stop="closeModal"
                  />
                  <button
                    v-if="searchQuery"
                    class="island-search-clear"
                    type="button"
                    aria-label="Clear search"
                    @click="searchQuery = ''"
                  >
                    <PhX :size="11" />
                  </button>
                </div>
                <button class="island-popup-close" type="button" aria-label="Close" @click="closeModal">
                  <PhX :size="13" />
                </button>
              </header>

              <div class="island-search-body">
                <div class="island-search-label">
                  <span>{{ searchQuery.trim() ? 'Results' : 'Recent & Library' }}</span>
                </div>
                <div v-if="searchSongs.length > 0" class="island-search-songs">
                  <div
                    v-for="songItem in searchSongs"
                    :key="songItem.id"
                    class="island-search-row"
                    @click="playSong(songItem)"
                  >
                    <div class="island-search-row-art">
                      <img :src="songItem.artworkUrl" alt="" draggable="false" />
                      <div class="island-search-row-hover-play">
                        <PhPlay :size="11" weight="fill" />
                      </div>
                    </div>
                    <div class="island-search-row-meta">
                      <div class="island-search-row-title">
                        <span class="text-truncate">{{ songItem.title }}</span>
                      </div>
                      <div class="island-search-row-subtitle text-truncate">
                        {{ songItem.artist }} · {{ songItem.album }}
                      </div>
                    </div>
                    <div class="island-search-row-end">
                      <span class="island-search-row-duration">
                        {{ timeLabel(songItem.durationMs) }}
                      </span>
                    </div>
                  </div>
                </div>
                <div v-else class="island-search-empty">
                  <PhMagnifyingGlass :size="22" />
                  <p>No results found</p>
                </div>
              </div>
            </template>

            <template v-else>
              <header class="island-popup-head">
                <div class="island-popup-tabs">
                  <button
                    class="island-popup-tab"
                    :class="{ on: activeModal === 'queue' }"
                    type="button"
                    @click="activeModal = 'queue'"
                  >
                    <PhList :size="15" />
                    <span>Queue</span>
                  </button>
                  <button
                    class="island-popup-tab"
                    :class="{ on: activeModal === 'lyrics' }"
                    type="button"
                    @click="activeModal = 'lyrics'"
                  >
                    <PhChatTeardropText :size="15" />
                    <span>Lyrics</span>
                  </button>
                </div>
                <button class="island-popup-close" type="button" aria-label="Close" @click="closeModal">
                  <PhX :size="13" />
                </button>
              </header>

              <div class="island-popup-body">
                <div v-if="activeModal === 'queue'" class="island-search-body">
                  <div class="island-search-songs">
                    <div
                      v-for="songItem in MINT_TRACKS"
                      :key="songItem.id"
                      class="island-search-row"
                      :class="{ 'is-current': songItem.id === activeTrack.id }"
                      @click="playSong(songItem)"
                    >
                      <div class="island-search-row-art">
                        <img :src="songItem.artworkUrl" alt="" draggable="false" />
                        <div class="island-search-row-hover-play">
                          <PhPlay :size="11" weight="fill" />
                        </div>
                      </div>
                      <div class="island-search-row-meta">
                        <div class="island-search-row-title">
                          <span class="text-truncate">{{ songItem.title }}</span>
                        </div>
                        <div class="island-search-row-subtitle text-truncate">
                          {{ songItem.artist }}
                        </div>
                      </div>
                      <div class="island-search-row-end">
                        <span v-if="songItem.id === activeTrack.id" class="island-now-tag">
                          Now Playing
                        </span>
                        <span v-else class="island-search-row-duration">
                          {{ timeLabel(songItem.durationMs) }}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div v-else class="island-lyrics-body">
                  <p v-if="lyricsStatus === 'loading'" class="island-lyrics-status">Loading lyrics…</p>
                  <p v-else-if="sungLyrics.length === 0" class="island-lyrics-status">
                    No synced lyrics available.
                  </p>
                  <button
                    v-for="(line, idx) in sungLyrics"
                    :key="`${line.startMs}-${idx}`"
                    type="button"
                    class="island-lyric-row"
                    :class="{
                      'is-active': idx === activeLyricIndex,
                      'is-past': idx < activeLyricIndex,
                    }"
                    @click="positionMs = line.startMs"
                  >
                    {{ line.text }}
                  </button>
                </div>
              </div>
            </template>
          </div>
        </Transition>

        <!-- THE FLOATING ISLAND PILL (Exact Mint Single-DOM Morphing Pill) -->
        <div
          class="nova-player-pill"
          :class="[
            `pill--${effectiveMode}`,
            {
              'is-active': true,
              'is-playing': isPlaying,
              'is-scrubbing': isScrubbing,
            },
          ]"
          @dblclick="cycleMode"
        >
          <div class="nova-ambient" aria-hidden="true" />

          <!-- Persistent Artwork Badge (Spinning vinyl in dot mode) -->
          <div
            class="nova-artwork-badge"
            :title="`${activeTrack.title} · ${activeTrack.artist}`"
            @click="onArtworkClick"
          >
            <img :src="activeTrack.artworkUrl" :alt="activeTrack.album" draggable="false" />
            <div v-if="effectiveMode !== 'dot'" class="nova-artwork-overlay">
              <PhArrowsOut :size="13" />
            </div>
          </div>

          <!-- Persistent Metadata -->
          <div
            class="nova-meta"
            :title="`${activeTrack.title} · ${activeTrack.artist}`"
            @click="onMetaClick"
          >
            <div class="nova-title">
              <span class="nova-title-text">{{ activeTrack.title }}</span>
            </div>
            <div class="nova-artist">
              {{ activeTrack.artist }}
            </div>
          </div>

          <!-- Scrubber (Exact Mint scaleX track) -->
          <div
            class="nova-scrubber"
            role="slider"
            aria-label="Progress"
            :aria-valuenow="displayPositionMs"
            :aria-valuemax="activeTrack.durationMs"
            @pointerdown.stop
          >
            <span class="nova-scrubber-time">{{ timeLabel(displayPositionMs) }}</span>
            <div
              ref="scrubberTrackRef"
              class="nova-scrubber-track"
              @pointerdown="onScrubPointerDown"
            >
              <div class="nova-scrubber-fill" :style="{ transform: `scaleX(${progressPercent / 100})` }" />
            </div>
            <span class="nova-scrubber-time nova-scrubber-time--right">
              -{{ timeLabel(activeTrack.durationMs - displayPositionMs) }}
            </span>
          </div>

          <!-- Transport Controls -->
          <div class="nova-transport">
            <button
              type="button"
              class="nova-btn nova-btn--prev"
              aria-label="Previous track"
              @click.stop="prevTrack"
            >
              <PhSkipBack :size="islandSettings.skin === 'apple' ? 20 : 13" weight="fill" />
            </button>

            <button
              type="button"
              class="nova-btn nova-btn--primary nova-btn--play"
              :aria-label="isPlaying ? 'Pause' : 'Play'"
              @click.stop="togglePlayPause"
            >
              <PhPause v-if="isPlaying" :size="islandSettings.skin === 'apple' ? 24 : 13" weight="fill" />
              <PhPlay v-else :size="islandSettings.skin === 'apple' ? 24 : 13" weight="fill" />
            </button>

            <button
              type="button"
              class="nova-btn nova-btn--next"
              aria-label="Next track"
              @click.stop="nextTrack"
            >
              <PhSkipForward :size="islandSettings.skin === 'apple' ? 20 : 13" weight="fill" />
            </button>
          </div>

          <!-- Actions (Volume, Search, Queue, Lyrics) -->
          <div class="nova-actions">
            <div class="nova-volume-control">
              <button
                type="button"
                class="nova-btn"
                :class="{ on: volumeOpen }"
                aria-label="Volume"
                @click.stop="volumeOpen = !volumeOpen"
              >
                <PhSpeakerSimpleSlash v-if="volumePercent === 0" :size="14" />
                <PhSpeakerLow v-else-if="volumePercent < 45" :size="14" />
                <PhSpeakerHigh v-else :size="14" />
              </button>
            </div>

            <div class="nova-action-group">
              <button
                type="button"
                class="nova-btn"
                :class="{ on: activeModal === 'search' }"
                aria-label="Search library"
                @click.stop="toggleModal('search')"
              >
                <PhMagnifyingGlass :size="14" />
              </button>

              <button
                type="button"
                class="nova-btn"
                :class="{ on: activeModal === 'queue' }"
                aria-label="Up Next Queue"
                @click.stop="toggleModal('queue')"
              >
                <PhList :size="15" />
              </button>

              <button
                type="button"
                class="nova-btn"
                :class="{ on: activeModal === 'lyrics' }"
                aria-label="Live Lyrics"
                @click.stop="toggleModal('lyrics')"
              >
                <PhChatTeardropText :size="15" />
              </button>
            </div>
          </div>
        </div>

        <!-- Volume Popover -->
        <Transition name="island-popup">
          <div v-if="volumeOpen && effectiveMode === 'expanded'" class="nova-volume-popover" @click.stop>
            <button
              type="button"
              class="nova-btn"
              :aria-label="volumePercent === 0 ? 'Unmute' : 'Mute'"
              @click="toggleMute"
            >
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

      <!-- Mini Settings Button that morphs into Floating Island Settings Window -->
      <div
        class="absolute z-40"
        :class="isBottomAnchor ? 'right-4 top-4 sm:right-5 sm:top-5' : 'bottom-4 right-4 sm:bottom-5 sm:right-5'"
        @click.stop
      >
        <Transition name="island-settings-morph" mode="out-in">
          <button
            v-if="!settingsOpen"
            key="btn"
            type="button"
            aria-label="Floating Island settings"
            class="clear-glass-pill inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-white/85 transition-all hover:scale-[1.03] hover:text-white"
            @click="settingsOpen = true"
          >
            <PhGear :size="14" weight="bold" />
            <span>Settings</span>
          </button>

          <section
            v-else
            key="panel"
            aria-label="Floating Island Settings"
            class="island-settings-window flex max-h-[min(395px,62vh)] w-[min(384px,calc(100vw-48px))] flex-col overflow-hidden rounded-[22px]"
          >
            <header class="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
              <div class="flex items-center gap-2">
                <PhGear :size="14" weight="bold" class="text-white/75" />
                <span class="text-xs font-semibold text-white">Floating Island Settings</span>
              </div>
              <button
                type="button"
                aria-label="Close settings"
                class="inline-flex h-6 w-6 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
                @click="settingsOpen = false"
              >
                <PhX :size="13" />
              </button>
            </header>

            <div class="island-settings-scroll flex-1 space-y-3.5 overflow-y-auto p-4 text-left">
              <!-- Skin chooser -->
              <div>
                <p class="mb-1.5 text-[11px] font-semibold text-white/75">Island skin</p>
                <div class="grid grid-cols-3 gap-1.5">
                  <button
                    v-for="s in skinOptions"
                    :key="s.id"
                    type="button"
                    class="rounded-xl px-2 py-1.5 text-[11px] font-medium transition-colors"
                    :class="
                      islandSettings.skin === s.id
                        ? 'bg-white text-[#111114]'
                        : 'bg-white/[0.07] text-white/75 hover:bg-white/[0.12] hover:text-white'
                    "
                    @click="islandSettings.skin = s.id"
                  >
                    {{ s.label }}
                  </button>
                </div>
              </div>

              <!-- Dropdown settings -->
              <div class="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <p class="mb-1 text-[11px] font-medium text-white/70">Glass material</p>
                  <GlassSelect
                    v-model="islandSettings.material"
                    :options="materialOptions"
                    label="Glass material"
                  />
                </div>

                <div>
                  <p class="mb-1 text-[11px] font-medium text-white/70">Inactive behavior</p>
                  <GlassSelect
                    v-model="islandSettings.behavior"
                    :options="behaviorOptions"
                    label="Inactive behavior"
                  />
                </div>

                <div>
                  <p class="mb-1 text-[11px] font-medium text-white/70">Collapse to</p>
                  <GlassSelect
                    v-model="islandSettings.collapseTo"
                    :options="collapseToOptions"
                    label="Collapse to"
                  />
                </div>

                <div>
                  <p class="mb-1 text-[11px] font-medium text-white/70">Collapse delay</p>
                  <GlassSelect
                    v-model="islandSettings.delay"
                    :options="delayOptions"
                    label="Collapse delay"
                  />
                </div>
              </div>

              <div>
                <p class="mb-1 text-[11px] font-medium text-white/70">Position</p>
                <GlassSelect
                  v-model="islandSettings.anchor"
                  :options="anchorOptions"
                  label="Position"
                />
              </div>

              <!-- All 6 real Mint behavior switches -->
              <div class="divide-y divide-white/[0.06] overflow-hidden rounded-2xl bg-white/[0.05]">
                <button
                  v-for="sw in behaviorSwitches"
                  :key="sw.key"
                  type="button"
                  role="switch"
                  :aria-checked="islandSettings[sw.key]"
                  class="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-white/[0.04]"
                  @click="islandSettings[sw.key] = !islandSettings[sw.key]"
                >
                  <span class="text-[11.5px] font-medium text-white/90">{{ sw.label }}</span>
                  <span class="st-switch" :class="{ on: islandSettings[sw.key] }" aria-hidden="true"><i /></span>
                </button>
              </div>

              <!-- Global shortcut -->
              <div class="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.05] px-3.5 py-2.5">
                <span class="text-[11.5px] font-medium text-white/85">Show the island</span>
                <kbd class="rounded-md border border-white/15 bg-white/[0.08] px-2 py-0.5 font-mono text-[10.5px] text-white/80">
                  Ctrl + Alt + Shift + I
                </kbd>
              </div>
            </div>
          </section>
        </Transition>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Verbatim CSS from Mint web/src/components/player/NovaIslandPlayer.vue (responsive to viewport) */
.nova-floating-island-wrapper {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 100%;
  user-select: none;
  z-index: 20;
}

.nova-floating-island-wrapper.align-left {
  align-items: flex-start;
}

.nova-floating-island-wrapper.align-right {
  align-items: flex-end;
}

.nova-floating-island-wrapper.pos-bottom {
  flex-direction: column-reverse;
}

.nova-player-pill {
  position: relative;
  display: flex;
  align-items: center;
  box-sizing: border-box;
  height: 44px;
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
  transform: translateZ(0);
  isolation: isolate;
  backface-visibility: hidden;
  will-change: width, transform;
  transition:
    width 380ms cubic-bezier(0.32, 0.72, 0, 1),
    min-width 380ms cubic-bezier(0.32, 0.72, 0, 1),
    max-width 380ms cubic-bezier(0.32, 0.72, 0, 1),
    height 380ms cubic-bezier(0.32, 0.72, 0, 1),
    padding 380ms cubic-bezier(0.32, 0.72, 0, 1),
    gap 380ms cubic-bezier(0.32, 0.72, 0, 1),
    border-radius 380ms cubic-bezier(0.32, 0.72, 0, 1),
    box-shadow 300ms ease,
    border-color 220ms ease;
}

.no-smooth .nova-player-pill,
.no-smooth .nova-artwork-badge,
.no-smooth .nova-meta,
.no-smooth .nova-scrubber,
.no-smooth .nova-transport,
.no-smooth .nova-actions {
  transition: none !important;
}

.nova-player-pill.pill--dot {
  width: 44px;
  min-width: 44px;
  max-width: 44px;
  padding: 0;
  gap: 0;
  justify-content: center;
  align-items: center;
  cursor: pointer;
}

.nova-player-pill.pill--compact {
  width: min(248px, 100%);
  min-width: min(220px, 100%);
  max-width: 100%;
  padding: 0 8px 0 6px;
  gap: 8px;
  justify-content: flex-start;
  cursor: pointer;
}

.nova-player-pill.pill--expanded {
  width: min(620px, 100%);
  min-width: 0;
  max-width: 100%;
  padding: 0 12px 0 8px;
  gap: 10px;
  justify-content: flex-start;
}

.nova-ambient {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  opacity: 0.45;
  border-radius: inherit;
  background: radial-gradient(ellipse 60% 80% at 50% 50%, rgba(252, 60, 68, 0.32), transparent 75%);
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
.nova-artwork-badge img { width: 100%; height: 100%; object-fit: cover; }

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

.nova-player-pill.pill--dot.is-active.is-playing .nova-artwork-badge img {
  animation: dot-vinyl-spin 14s linear infinite;
}

.nova-player-pill.pill--dot.is-active:not(.is-playing) .nova-artwork-badge img {
  animation: dot-vinyl-spin 14s linear infinite;
  animation-play-state: paused;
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
  color: #ffffff;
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
    opacity 240ms ease,
    transform 280ms cubic-bezier(0.32, 0.72, 0, 1);
}

.nova-player-pill.pill--dot .nova-meta {
  max-width: 0 !important;
  opacity: 0 !important;
  pointer-events: none !important;
  overflow: hidden !important;
  margin: 0 !important;
  padding: 0 !important;
}

.nova-player-pill.pill--compact .nova-meta { display: flex; flex: 1; min-width: 0; max-width: 165px; }
.nova-player-pill.pill--compact .nova-meta .nova-artist { max-height: 0; opacity: 0; overflow: hidden; }
.nova-player-pill.pill--expanded .nova-meta { display: flex; min-width: 80px; max-width: 135px; }
.nova-player-pill.pill--expanded .nova-meta .nova-artist { max-height: 18px; opacity: 1; margin-top: 1px; }

.nova-title {
  display: inline-flex;
  align-items: center;
  font-size: 12px;
  font-weight: 600;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nova-title-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nova-artist { font-size: 10.5px; font-weight: 500; color: rgba(255, 255, 255, 0.65); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.nova-scrubber {
  position: relative;
  z-index: 1;
  display: flex;
  flex: 0 0 auto;
  height: 16px;
  align-items: center;
  gap: 7px;
  transition:
    flex-grow 380ms cubic-bezier(0.32, 0.72, 0, 1),
    max-width 380ms cubic-bezier(0.32, 0.72, 0, 1),
    opacity 240ms ease;
}
.nova-player-pill.pill--expanded .nova-scrubber { flex: 1 1 auto; min-width: 60px; max-width: 240px; opacity: 1; }
.nova-player-pill:not(.pill--expanded) .nova-scrubber { max-width: 0 !important; opacity: 0 !important; pointer-events: none !important; overflow: hidden !important; gap: 0 !important; }

.nova-scrubber-time { flex: 0 0 auto; font-size: 10px; font-weight: 500; font-variant-numeric: tabular-nums; color: rgba(255, 255, 255, 0.6); }
.nova-scrubber-time--right { text-align: right; }

.nova-scrubber-track {
  position: relative;
  flex: 1;
  min-width: 40px;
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
.nova-scrubber-fill { width: 100%; height: 100%; background: #ffffff; border-radius: 9999px; transform-origin: left center; transition: transform 100ms linear; }
.nova-player-pill.is-scrubbing .nova-scrubber-fill { transition: none; }

.nova-transport { position: relative; z-index: 1; display: flex; align-items: center; }
.nova-player-pill.pill--compact .nova-transport .nova-btn--prev,
.nova-player-pill.pill--compact .nova-transport .nova-btn--next,
.nova-player-pill.pill--dot .nova-transport { max-width: 0 !important; opacity: 0 !important; pointer-events: none !important; overflow: hidden !important; margin: 0 !important; padding: 0 !important; gap: 0 !important; }
.nova-player-pill.pill--compact .nova-btn--play { width: 28px; height: 28px; }
.nova-player-pill.pill--expanded .nova-transport { gap: 4px; }

.nova-actions { position: relative; z-index: 1; display: flex; align-items: center; }
.nova-player-pill.pill--expanded .nova-actions { gap: 3px; max-width: 200px; opacity: 1; }
.nova-player-pill:not(.pill--expanded) .nova-actions { max-width: 0 !important; opacity: 0 !important; pointer-events: none !important; overflow: hidden !important; gap: 0 !important; }
.nova-action-group { display: flex; align-items: center; gap: 3px; }

.nova-btn {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.7);
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease, transform 120ms ease;
}
.nova-btn:hover { color: #ffffff; background: rgba(255, 255, 255, 0.08); }
.nova-btn:active { transform: scale(0.92); }
.nova-btn--primary { width: 30px; height: 30px; background: rgba(255, 255, 255, 0.12); color: #ffffff; }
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
.pos-bottom .nova-volume-popover { top: auto; bottom: calc(100% + 8px); }
.nova-volume-range { width: 120px; height: 4px; accent-color: #ffffff; cursor: pointer; }

/* FLOATING POPUP OVERLAYS */
.island-popup {
  position: absolute;
  width: min(440px, calc(100vw - 48px));
  max-width: 100%;
  height: min(320px, 52vh);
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
.pos-top .island-popup { top: calc(100% + 10px); }
.pos-bottom .island-popup { bottom: calc(100% + 10px); }
.align-left .island-popup { left: 0; }
.align-right .island-popup { right: 0; }

.island-popup-head,
.island-search-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.island-popup-tabs { display: flex; gap: 6px; }
.island-popup-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 12px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.7);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}
.island-popup-tab.on { color: #ffffff; background: rgba(255, 255, 255, 0.14); }
.island-popup-close {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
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
  height: 36px;
  padding: 0 10px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.island-search-icon { color: rgba(255, 255, 255, 0.5); display: grid; place-items: center; }
.island-search-input { flex: 1; min-width: 0; border: none; background: transparent; outline: none; color: #fff; font-size: 13px; }
.island-search-input::placeholder { color: rgba(255, 255, 255, 0.45); }
.island-search-clear { display: grid; place-items: center; width: 18px; height: 18px; border-radius: 50%; border: none; background: rgba(255, 255, 255, 0.12); color: rgba(255, 255, 255, 0.7); cursor: pointer; }
.island-search-body { flex: 1; min-height: 0; overflow-y: auto; padding: 8px 10px 12px; display: flex; flex-direction: column; gap: 6px; }
.island-search-label { padding: 4px 6px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: rgba(255, 255, 255, 0.5); }
.island-search-songs { display: flex; flex-direction: column; gap: 2px; }
.island-search-row { display: flex; align-items: center; gap: 10px; padding: 6px 8px; border-radius: 8px; cursor: pointer; transition: background 120ms ease; }
.island-search-row:hover, .island-search-row.is-current { background: rgba(255, 255, 255, 0.08); }
.island-search-row-art { position: relative; width: 32px; height: 32px; border-radius: 6px; overflow: hidden; flex: 0 0 32px; }
.island-search-row-art img { width: 100%; height: 100%; object-fit: cover; }
.island-search-row-hover-play { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(0, 0, 0, 0.5); color: #fff; opacity: 0; transition: opacity 120ms ease; }
.island-search-row:hover .island-search-row-hover-play { opacity: 1; }
.island-search-row-meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.island-search-row-title { font-size: 12.5px; font-weight: 500; color: #fff; }
.island-search-row-subtitle { font-size: 11px; color: rgba(255, 255, 255, 0.6); }
.island-search-row-end { flex: 0 0 auto; }
.island-search-row-duration { font-size: 11px; color: rgba(255, 255, 255, 0.45); font-variant-numeric: tabular-nums; }
.island-now-tag { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: #ff7b8a; }
.island-search-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 40px 16px; color: rgba(255, 255, 255, 0.45); font-size: 13px; }
.island-lyrics-body { flex: 1; min-height: 0; overflow-y: auto; padding: 12px 14px 18px; display: flex; flex-direction: column; gap: 6px; }
.island-lyrics-status { margin: auto; font-size: 12px; color: rgba(255, 255, 255, 0.5); }
.island-lyric-row { border: none; background: transparent; padding: 5px 8px; border-radius: 8px; text-align: left; font-size: 14px; font-weight: 600; line-height: 1.35; color: rgba(255, 255, 255, 0.5); cursor: pointer; }
.island-lyric-row.is-active { color: #fff; background: rgba(255, 255, 255, 0.08); }
.island-lyric-row.is-past { color: rgba(255, 255, 255, 0.35); }
.text-truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* Floating Island Settings Window */
.island-settings-window {
  background: rgba(18, 18, 24, 0.92);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow:
    0 28px 72px -12px rgba(0, 0, 0, 0.78),
    inset 0 1px 0 rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(36px) saturate(175%);
  -webkit-backdrop-filter: blur(36px) saturate(175%);
}

.island-settings-scroll {
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.18) transparent;
}

.island-settings-morph-enter-active,
.island-settings-morph-leave-active {
  transition:
    opacity 220ms cubic-bezier(0.32, 0.72, 0, 1),
    transform 260ms cubic-bezier(0.32, 0.72, 0, 1);
  transform-origin: bottom right;
}

.island-settings-morph-enter-from,
.island-settings-morph-leave-to {
  opacity: 0;
  transform: scale(0.92) translateY(8px);
}

.island-popup-enter-active,
.island-popup-leave-active {
  transition:
    opacity 240ms cubic-bezier(0.32, 0.72, 0, 1),
    transform 280ms cubic-bezier(0.32, 0.72, 0, 1);
  transform-origin: top center;
}
.pos-bottom .island-popup-enter-active,
.pos-bottom .island-popup-leave-active {
  transform-origin: bottom center;
}
.island-popup-enter-from,
.island-popup-leave-to {
  opacity: 0;
  transform: scale(0.96) translateY(-8px);
}

/* ---- Material & Skin overrides (placed last to win cascade over base .nova-* rules) ---- */
.material-frosted .nova-player-pill {
  background: rgb(241 242 245 / 88%);
  color: #1d1d20;
  border-color: rgb(255 255 255 / 55%);
  box-shadow:
    0 18px 44px -8px rgb(0 0 0 / 32%),
    inset 0 1px 0 rgb(255 255 255 / 80%);
}
.material-frosted .nova-ambient { display: none; }
.material-frosted .nova-title { color: #1d1d20; }
.material-frosted .nova-artist { color: rgba(32, 33, 36, 0.62); }
.material-frosted .nova-scrubber-time { color: rgba(32, 33, 36, 0.62); }
.material-frosted .nova-scrubber-track { background: rgba(32, 33, 36, 0.16); }
.material-frosted .nova-scrubber-fill { background: #1d1d20; }
.material-frosted .nova-btn { color: rgba(32, 33, 36, 0.66); }
.material-frosted .nova-btn:hover { color: #1d1d20; background: rgba(32, 33, 36, 0.08); }
.material-frosted .nova-btn--primary { background: rgba(32, 33, 36, 0.1); color: #1d1d20; }
.material-frosted .nova-btn.on { color: #1d1d20; background: rgba(32, 33, 36, 0.14); }

.skin-apple.material-dark .nova-player-pill {
  color: #fff;
  background: #000;
  border: 0;
  box-shadow: 0 20px 50px -8px rgba(0, 0, 0, 0.78);
}
.skin-apple .nova-ambient { display: none; }
.skin-apple .nova-player-pill.pill--expanded {
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr);
  grid-template-rows: 56px 20px 36px 26px;
  grid-template-areas: 'art meta' 'progress progress' 'transport transport' 'actions actions';
  gap: 8px 14px;
  width: min(400px, 100%);
  min-width: 0;
  max-width: 100%;
  height: 200px;
  padding: 12px 22px;
  border-radius: 36px;
}
.skin-apple .nova-player-pill.pill--expanded .nova-artwork-badge {
  grid-area: art;
  width: 56px;
  height: 56px;
  flex-basis: 56px;
  border-radius: 12px;
}
.skin-apple .nova-player-pill.pill--expanded .nova-meta { grid-area: meta; width: 100%; min-width: 0; max-width: none; }
.skin-apple .nova-player-pill.pill--expanded .nova-title { font-size: 15px; }
.skin-apple .nova-player-pill.pill--expanded .nova-artist { font-size: 13px; }
.skin-apple .nova-player-pill.pill--expanded .nova-scrubber { grid-area: progress; width: 100%; min-width: 0; max-width: none; }
.skin-apple .nova-player-pill.pill--expanded .nova-transport { grid-area: transport; justify-content: center; gap: 16px; width: 100%; }
.skin-apple .nova-player-pill.pill--expanded .nova-actions { grid-area: actions; justify-self: center; max-width: none; }
.skin-apple .nova-player-pill.pill--expanded .nova-transport .nova-btn { width: 36px; height: 36px; max-width: 36px; }
.skin-apple .nova-player-pill.pill--expanded .nova-btn--primary { background: transparent; }

.skin-editorial .nova-player-pill.pill--expanded {
  width: min(640px, 100%);
  min-width: 0;
  max-width: 100%;
  height: 174px;
  border-radius: 24px;
  padding: 16px 20px;
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr) auto;
  grid-template-rows: 52px 18px 40px;
  grid-template-areas:
    'art meta actions'
    'progress progress progress'
    'transport transport transport';
  gap: 10px 14px;
}
.skin-editorial .nova-player-pill.pill--expanded .nova-artwork-badge {
  grid-area: art;
  width: 52px;
  height: 52px;
  flex-basis: 52px;
  border-radius: 10px;
}
.skin-editorial .nova-player-pill.pill--expanded .nova-meta { grid-area: meta; width: 100%; min-width: 0; max-width: none; }
.skin-editorial .nova-player-pill.pill--expanded .nova-title { font-size: 15px; }
.skin-editorial .nova-player-pill.pill--expanded .nova-artist { font-size: 13px; }
.skin-editorial .nova-player-pill.pill--expanded .nova-actions { grid-area: actions; justify-self: end; align-self: center; max-width: none; }
.skin-editorial .nova-player-pill.pill--expanded .nova-scrubber { grid-area: progress; width: 100%; min-width: 0; max-width: none; }
.skin-editorial .nova-player-pill.pill--expanded .nova-transport { grid-area: transport; justify-content: center; gap: 16px; width: 100%; }
.skin-editorial .nova-player-pill.pill--expanded .nova-transport .nova-btn { width: 34px; height: 34px; max-width: 34px; }
.skin-editorial .nova-player-pill.pill--expanded .nova-transport .nova-btn--play {
  width: 40px;
  height: 40px;
  background: #fff;
  color: #000;
}

/* Responsive adaptations for compact viewports */
@media (max-width: 640px) {
  .nova-player-pill.pill--expanded {
    gap: 6px;
    padding: 0 8px 0 6px;
  }
  .nova-floating-island-wrapper:not(.skin-apple):not(.skin-editorial) .nova-player-pill.pill--expanded .nova-scrubber-time {
    display: none;
  }
  .nova-floating-island-wrapper:not(.skin-apple):not(.skin-editorial) .nova-player-pill.pill--expanded .nova-meta {
    min-width: 56px;
    max-width: 92px;
  }
  .skin-editorial .nova-player-pill.pill--expanded {
    padding: 14px;
    gap: 8px 10px;
  }
  .skin-apple .nova-player-pill.pill--expanded {
    padding: 12px 16px;
  }
}
</style>
