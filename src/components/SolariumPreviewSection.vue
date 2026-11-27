<script setup lang="ts">
import { PhCornersOut, PhQuotes, PhSparkle } from '@phosphor-icons/vue';

const highlights = [
  {
    icon: PhCornersOut,
    title: 'Full-screen canvas',
    detail: 'Album art and ambient light fill the entire screen.',
  },
  {
    icon: PhSparkle,
    title: 'Floating dock',
    detail: 'Controls stay out of the way until you reach for them.',
  },
  {
    icon: PhQuotes,
    title: 'Live lyrics',
    detail: 'Syllable-synced lyrics right beside the cover.',
  },
];
</script>

<template>
  <div>
    <div class="max-w-[600px]">
      <p class="font-mono text-xs text-accent-text">Solarium</p>
      <h2 class="hero-text-shadow mt-2 text-3xl font-semibold tracking-[-0.03em] text-fg sm:text-4xl">
        When the album takes the whole room.
      </h2>
      <p class="mt-2.5 text-sm leading-relaxed text-muted sm:text-base">
        Full-screen artwork, live lyrics, and a quiet floating dock.
      </p>
    </div>

    <div class="mt-8 grid gap-6 lg:grid-cols-12 lg:items-stretch">
      <figure class="clear-glass-stage overflow-hidden rounded-[26px] p-2.5 sm:p-3 lg:col-span-8">
        <div class="overflow-hidden rounded-[18px]">
          <img
            src="/mockups/mint-solarium.webp"
            alt="Mint Solarium immersive fullscreen mode with live karaoke lyrics"
            width="1440"
            height="900"
            loading="lazy"
            class="block aspect-[16/10] w-full object-cover"
          />
        </div>
      </figure>

      <div class="flex flex-col justify-between gap-4 lg:col-span-4">
        <div
          v-for="item in highlights"
          :key="item.title"
          class="clear-glass flex flex-1 flex-col justify-center rounded-[22px] p-5"
        >
          <div class="flex items-center gap-2.5">
            <span class="clear-glass-inner inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-fg">
              <component :is="item.icon" :size="15" weight="duotone" />
            </span>
            <h3 class="text-sm font-semibold tracking-[-0.015em] text-fg">
              {{ item.title }}
            </h3>
          </div>
          <p class="mt-2 text-xs leading-relaxed text-muted">
            {{ item.detail }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
