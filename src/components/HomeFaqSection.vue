<script setup lang="ts">
import { ref } from 'vue';
import { PhArrowRight, PhCaretDown } from '@phosphor-icons/vue';
import { trackFaqToggled } from '@/utils/posthog';

interface HomeFaq {
  id: string;
  question: string;
  answer: string;
}

const faqs: HomeFaq[] = [
  {
    id: 'free',
    question: 'Is Mint free and ad-free?',
    answer: 'Yes. Mint is completely free for Windows, macOS, and Linux, with zero ads and no paid tiers.',
  },
  {
    id: 'platforms',
    question: 'Where is Mint available? Are mobile versions coming?',
    answer:
      'Mint is available on desktop for Windows 10 & 11 (x64), macOS 12+ (Apple Silicon), and Linux (x86_64 AppImage and .deb). Mobile apps for iOS and Android are already in development.',
  },
  {
    id: 'subscriptions',
    question: 'Do I need a Spotify, Apple Music, or TIDAL subscription?',
    answer:
      'Local music works offline with no streaming subscription required (a free Mint account is required to sign in). Spotify, Apple Music, and TIDAL connect to your existing subscription.',
  },
  {
    id: 'no-youtube-redirect',
    question: 'Why doesn’t Mint redirect songs to YouTube Music?',
    answer:
      'Other apps quietly swap your songs for YouTube uploads. Mint plays every track natively from its own service.',
  },
  {
    id: 'privacy-local',
    question: 'What happens to my credentials and local music?',
    answer:
      'Your music and library stay on your device. Account tokens are encrypted locally via Windows DPAPI, macOS Keychain, or Linux Secret Service and never shared.',
  },
];

const openId = ref<string | null>(faqs[0]!.id);

function toggle(id: string): void {
  const expanded = openId.value !== id;
  openId.value = expanded ? id : null;
  trackFaqToggled(id, 'home', expanded);
}
</script>

<template>
  <div>
    <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div class="max-w-[560px]">
        <p class="font-mono text-xs text-accent-text">FAQ</p>
        <h2 class="hero-text-shadow mt-2 text-3xl font-semibold tracking-[-0.03em] text-fg sm:text-4xl">
          Questions, answered plainly.
        </h2>
      </div>

      <RouterLink
        to="/support"
        class="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-fg"
      >
        <span>More in Support &amp; FAQ</span>
        <PhArrowRight :size="13" />
      </RouterLink>
    </div>

    <div class="clear-glass mt-7 divide-y divide-white/[0.07] rounded-[26px] px-6 py-2 sm:px-8">
      <div v-for="item in faqs" :key="item.id">
        <button
          type="button"
          class="flex w-full items-center justify-between gap-4 py-5 text-left"
          :aria-expanded="openId === item.id"
          :aria-controls="`home-faq-${item.id}`"
          @click="toggle(item.id)"
        >
          <span class="text-sm font-semibold text-fg sm:text-base">{{ item.question }}</span>
          <PhCaretDown
            :size="16"
            class="shrink-0 text-muted transition-transform duration-200"
            :class="openId === item.id ? 'rotate-180 text-fg' : ''"
          />
        </button>

        <div
          :id="`home-faq-${item.id}`"
          class="faq-collapse"
          :class="{ 'is-open': openId === item.id }"
          :aria-hidden="openId !== item.id"
        >
          <div class="overflow-hidden">
            <p class="pb-5 pr-8 text-sm leading-relaxed text-muted">
              {{ item.answer }}
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.faq-collapse {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows 280ms cubic-bezier(0.32, 0.72, 0, 1),
    opacity 220ms ease;
}

.faq-collapse.is-open {
  grid-template-rows: 1fr;
  opacity: 1;
}

@media (prefers-reduced-motion: reduce) {
  .faq-collapse {
    transition: none;
  }
}
</style>
