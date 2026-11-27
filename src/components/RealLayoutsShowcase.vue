<script setup lang="ts">
import { ref } from 'vue';

type ShowcaseGroup = 'layouts' | 'glaze' | 'immersive' | 'players';

interface SvgSpecimen {
  id: string;
  label: string;
  note: string;
  src: string;
}

const activeGroup = ref<ShowcaseGroup>('layouts');

const groups: { id: ShowcaseGroup; label: string; count: number }[] = [
  { id: 'layouts', label: 'Shell Layouts', count: 4 },
  { id: 'glaze', label: 'Glaze Materials', count: 4 },
  { id: 'immersive', label: 'Immersive Modes', count: 6 },
  { id: 'players', label: 'Player Bars', count: 4 },
];

const specimens: Record<ShowcaseGroup, SvgSpecimen[]> = {
  layouts: [
    {
      id: 'calico',
      label: 'Calico',
      note: 'Integrated translucent rail with continuous surface framing.',
      src: '/svg/Calico.svg',
    },
    {
      id: 'nova',
      label: 'Mint Nova',
      note: 'Suspended glass sidebar + top Floating Island capsule.',
      src: '/svg/Nova.svg',
    },
    {
      id: 'mojave',
      label: 'Mojave',
      note: 'Album-derived ambient frame and comfy bottom bar.',
      src: '/svg/Mojave.svg',
    },
    {
      id: 'mavericks',
      label: 'Mavericks',
      note: 'Unified top LCD transport bar across the window header.',
      src: '/svg/Maverick.svg',
    },
  ],
  glaze: [
    {
      id: 'diffused',
      label: 'Diffused',
      note: 'Soft blur, no hard rim.',
      src: '/svg/Glaze/diffused.svg',
    },
    {
      id: 'liquid-glass',
      label: 'Liquid Glass',
      note: 'Deep refraction, bright specular rim.',
      src: '/svg/Glaze/liquid-glass.svg',
    },
    {
      id: 'minimal',
      label: 'Minimal',
      note: 'Flat, one-pixel hairline.',
      src: '/svg/Glaze/minimal.svg',
    },
    {
      id: 'none',
      label: 'None',
      note: 'Opaque panels, zero blur.',
      src: '/svg/Glaze/none.svg',
    },
  ],
  immersive: [
    {
      id: 'solarium',
      label: 'Solarium',
      note: 'Full-window artwork scene + floating glass transport dock.',
      src: '/svg/Immersive/solarium.svg',
    },
    {
      id: 'sonoma',
      label: 'Sonoma',
      note: 'Integrated glass controls with editorial lyric focus.',
      src: '/svg/Immersive/sonoma.svg',
    },
    {
      id: 'one',
      label: 'One',
      note: 'Centered cover framing with integrated controls.',
      src: '/svg/Immersive/one.svg',
    },
    {
      id: 'one-classic',
      label: 'One Classic',
      note: 'Full-width bottom transport dock.',
      src: '/svg/Immersive/one-classic.svg',
    },
    {
      id: 'spectrum-deck',
      label: 'Spectrum Deck',
      note: 'Audio-reactive deck layout.',
      src: '/svg/Immersive/spectrum-deck.svg',
    },
    {
      id: 'minimal',
      label: 'Minimal',
      note: 'Quiet artwork-first presentation.',
      src: '/svg/Immersive/minimal.svg',
    },
  ],
  players: [
    {
      id: 'floating-island',
      label: 'Floating Island',
      note: 'Morphing dot / compact / expanded capsule.',
      src: '/svg/Players/Floating-Island.svg',
    },
    {
      id: 'comfy',
      label: 'Comfy',
      note: 'Roomy bar with large artwork and full controls.',
      src: '/svg/Players/Comfy.svg',
    },
    {
      id: 'compact',
      label: 'Compact',
      note: 'Reduced height, everything still visible.',
      src: '/svg/Players/Compact.svg',
    },
    {
      id: 'compact-inline',
      label: 'Compact Inline',
      note: 'Minimal strip with accent-driven progress.',
      src: '/svg/Players/Compact-Inline.svg',
    },
  ],
};
</script>

<template>
  <div>
    <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div class="max-w-[580px]">
        <p class="font-mono text-xs text-muted">Actual Settings Schematics · web/public/svg/</p>
        <h2 class="hero-text-shadow mt-2 text-3xl font-semibold tracking-[-0.03em] text-fg sm:text-4xl">
          Every layout, material, and player shape shipped inside Mint.
        </h2>
      </div>

      <div
        role="tablist"
        aria-label="Mint layout categories"
        class="clear-glass-pill inline-flex shrink-0 flex-wrap items-center rounded-full p-1"
      >
        <button
          v-for="group in groups"
          :key="group.id"
          type="button"
          role="tab"
          :aria-selected="activeGroup === group.id"
          class="whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors"
          :class="
            activeGroup === group.id
              ? 'bg-btn-primary-bg text-btn-primary-fg'
              : 'text-muted hover:text-fg'
          "
          @click="activeGroup = group.id"
        >
          {{ group.label }}
        </button>
      </div>
    </div>

    <div
      class="mt-8 grid gap-5"
      :class="
        specimens[activeGroup].length === 6
          ? 'sm:grid-cols-2 lg:grid-cols-3'
          : 'sm:grid-cols-2 lg:grid-cols-4'
      "
    >
      <figure
        v-for="item in specimens[activeGroup]"
        :key="item.id"
        class="clear-glass overflow-hidden rounded-[22px] p-4"
      >
        <div class="overflow-hidden rounded-xl bg-black/25">
          <img
            :src="item.src"
            :alt="`${item.label} schematic in Mint`"
            width="320"
            height="200"
            loading="lazy"
            class="block aspect-[16/10] w-full object-contain"
          />
        </div>
        <figcaption class="mt-3.5">
          <p class="text-sm font-semibold text-fg">{{ item.label }}</p>
          <p class="mt-1 text-xs leading-relaxed text-muted">{{ item.note }}</p>
        </figcaption>
      </figure>
    </div>
  </div>
</template>
