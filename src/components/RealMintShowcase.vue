<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { MINT_TRACKS, useAmbientArt, type WebGLMotionStyle } from '@/composables/useAmbientArt';
import { trackDemoInteraction } from '@/utils/posthog';

interface ShowcaseTab {
  id: 'calico' | 'nova' | 'mojave' | 'mavericks';
  label: string;
  caption: string;
  trackId: string;
  motionStyle: WebGLMotionStyle;
  src: string;
}

const { activeMotionStyle, activeTrack, setActiveTrack, setMotionStyle } = useAmbientArt();

const tabs: ShowcaseTab[] = [
  {
    id: 'calico',
    label: 'Calico',
    caption:
      'Calico dark immersive layout playing "Not Allowed" — TV Girl with Mint Mixes, Albums & Playlists.',
    trackId: 'not-allowed',
    motionStyle: 'mint',
    src: '/mockups/mint-calico-dark.webp',
  },
  {
    id: 'nova',
    label: 'Nova',
    caption:
      'Nova suspended glass sidebar + Dynamic Floating Island playing "Starboy" — The Weeknd, Daft Punk.',
    trackId: 'starboy',
    motionStyle: 'aurora',
    src: '/mockups/mint-nova-dark.webp',
  },
  {
    id: 'mojave',
    label: 'Mojave',
    caption:
      'Mojave album-tinted ambient frame playing "The Less I Know The Better" — Tame Impala.',
    trackId: 'currents',
    motionStyle: 'orbit',
    src: '/mockups/mint-mojave-dark.webp',
  },
  {
    id: 'mavericks',
    label: 'Mavericks',
    caption:
      'Mavericks unified top LCD transport bar playing "Nights" — Frank Ocean.',
    trackId: 'blonde',
    motionStyle: 'pulse',
    src: '/mockups/mint-mavericks-dark.webp',
  },
];

const motionModes: { id: WebGLMotionStyle; label: string }[] = [
  { id: 'mint', label: 'Default' },
  { id: 'aurora', label: 'Aurora' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'pulse', label: 'Pulse' },
  { id: 'prism', label: 'Prism' },
];

const activeId = ref<ShowcaseTab['id']>('calico');
const tabDirection = ref<'next' | 'prev'>('next');
const currentTab = computed(() => tabs.find((t) => t.id === activeId.value) ?? tabs[0]!);
const transitionName = computed(() =>
  tabDirection.value === 'next' ? 'showcase-next' : 'showcase-prev',
);

const initialTrack = MINT_TRACKS.find((t) => t.id === tabs[0]!.trackId) ?? MINT_TRACKS[0]!;
setActiveTrack(initialTrack.id, tabs[0]!.motionStyle);

function selectTab(id: ShowcaseTab['id']): void {
  if (id === activeId.value) return;
  const oldIdx = tabs.findIndex((t) => t.id === activeId.value);
  const newIdx = tabs.findIndex((t) => t.id === id);
  tabDirection.value = newIdx >= oldIdx ? 'next' : 'prev';
  activeId.value = id;
  const tab = tabs[newIdx] ?? tabs[0]!;
  setActiveTrack(tab.trackId, tab.motionStyle);
  trackDemoInteraction('app_showcase', 'select_layout', tab.id);
}

function selectMotionStyle(style: WebGLMotionStyle): void {
  setMotionStyle(style);
  trackDemoInteraction('app_showcase', 'select_motion_style', style);
}

onMounted(() => {
  for (const tab of tabs) {
    const img = new Image();
    img.src = tab.src;
  }
});
</script>

<template>
  <div class="mx-auto max-w-[1040px]">
    <!-- Top Tabs inside Clear Glass Pills -->
    <div class="mb-5 flex flex-wrap items-center justify-center gap-2">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        class="rounded-full px-4 py-1.5 text-xs font-medium transition-all"
        :class="
          activeId === tab.id
            ? 'bg-btn-primary-bg text-btn-primary-fg shadow-md'
            : 'clear-glass-pill text-muted hover:text-fg'
        "
        @click="selectTab(tab.id)"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- Completely CLEAR borderless glass stage -->
    <figure class="clear-glass-stage overflow-hidden rounded-[28px] p-2.5 sm:p-3.5">
      <div class="showcase-viewport relative aspect-[16/10] w-full overflow-hidden rounded-[18px]">
        <Transition :name="transitionName">
          <img
            :key="currentTab.id"
            :src="currentTab.src"
            :alt="`Mint desktop application — ${currentTab.label}`"
            width="1440"
            height="900"
            fetchpriority="high"
            class="showcase-frame absolute inset-0 block h-full w-full object-cover"
          />
        </Transition>
      </div>

      <figcaption class="flex flex-wrap items-center justify-between gap-3 px-2 pb-1 pt-3">
        <div class="clear-glass-inner flex min-w-0 items-center gap-2 rounded-full py-1 pl-1 pr-3">
          <img
            :src="activeTrack.artworkUrl"
            :alt="activeTrack.album"
            width="24"
            height="24"
            class="h-6 w-6 shrink-0 rounded-full object-cover"
          />
          <span class="max-w-[240px] truncate text-[11.5px] font-medium text-fg">
            {{ activeTrack.title }}
            <span class="text-muted">· {{ activeTrack.artist }}</span>
          </span>
        </div>

        <div class="flex shrink-0 items-center gap-2">
          <span class="font-mono text-[10.5px] text-subtle">Background:</span>
          <div class="clear-glass-inner inline-flex flex-wrap rounded-full p-0.5 text-[10.5px]">
            <button
              v-for="m in motionModes"
              :key="m.id"
              type="button"
              class="rounded-full px-2.5 py-0.5 font-medium transition-colors"
              :class="
                activeMotionStyle === m.id
                  ? 'bg-btn-primary-bg text-btn-primary-fg'
                  : 'text-muted hover:text-fg'
              "
              @click="selectMotionStyle(m.id)"
            >
              {{ m.label }}
            </button>
          </div>
        </div>
      </figcaption>
    </figure>
  </div>
</template>

<style scoped>
.showcase-next-enter-active,
.showcase-next-leave-active,
.showcase-prev-enter-active,
.showcase-prev-leave-active {
  transition:
    opacity 380ms cubic-bezier(0.32, 0.72, 0, 1),
    transform 420ms cubic-bezier(0.32, 0.72, 0, 1),
    filter 380ms cubic-bezier(0.32, 0.72, 0, 1);
  will-change: transform, opacity, filter;
}

.showcase-next-enter-from {
  opacity: 0;
  transform: translate3d(24px, 0, 0) scale(0.985);
  filter: blur(8px);
}

.showcase-next-leave-to {
  opacity: 0;
  transform: translate3d(-24px, 0, 0) scale(0.985);
  filter: blur(8px);
}

.showcase-prev-enter-from {
  opacity: 0;
  transform: translate3d(-24px, 0, 0) scale(0.985);
  filter: blur(8px);
}

.showcase-prev-leave-to {
  opacity: 0;
  transform: translate3d(24px, 0, 0) scale(0.985);
  filter: blur(8px);
}

:root[data-motion='reduced'] .showcase-next-enter-active,
:root[data-motion='reduced'] .showcase-next-leave-active,
:root[data-motion='reduced'] .showcase-prev-enter-active,
:root[data-motion='reduced'] .showcase-prev-leave-active {
  transition: opacity 120ms linear;
}
:root[data-motion='reduced'] .showcase-next-enter-from,
:root[data-motion='reduced'] .showcase-next-leave-to,
:root[data-motion='reduced'] .showcase-prev-enter-from,
:root[data-motion='reduced'] .showcase-prev-leave-to {
  transform: none;
  filter: none;
}
</style>
