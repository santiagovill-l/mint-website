<script setup lang="ts">
import { ref } from 'vue';
import { PhArrowUpRight, PhCaretDown, PhDiscordLogo } from '@phosphor-icons/vue';
import { SITE_CONFIG } from '@/config/site';
import { trackFaqToggled, trackOutboundLink } from '@/utils/posthog';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const faqs: FaqItem[] = [
  {
    id: 'native-playback',
    question: 'Does Mint convert Spotify or Apple Music tracks into YouTube Music streams?',
    answer:
      'No. Every platform plays natively through its own official pipeline: Local files via .NET 10 + ManagedBass 32-bit float, Spotify via the official Web Playback SDK and Spotify Soloist with Widevine CDM, Apple Music via MusicKit JS and FairPlay, TIDAL via official API v2 (OAuth 2.0 + PKCE) and its web player inside Mint’s isolated DRM host, YouTube Music via native C# InnerTube, and SoundCloud via OAuth 2.0 direct streaming.',
  },
  {
    id: 'providers',
    question: 'Do I need paid subscriptions for Spotify, Apple Music, or TIDAL?',
    answer:
      'Local library playback is completely free and works offline. Streaming integrations connect directly to your existing accounts — Spotify Web Playback requires Spotify Premium, Apple Music requires an active Apple Music subscription, and full-length TIDAL playback requires an active TIDAL subscription.',
  },
  {
    id: 'bit-perfect',
    question: 'How does bit-perfect WASAPI playback work in Mint?',
    answer:
      'Mint runs a native .NET 10 + ManagedBass audio sidecar outside the interface’s web view. When Exclusive WASAPI is enabled on a compatible DAC, Mint reports the exact capability granted by Windows rather than faking bit-perfect badges.',
  },
  {
    id: 'lyrics',
    question: 'Where do synchronized karaoke lyrics come from?',
    answer:
      'Mint checks embedded local ID3v2 SYLT tags first, then resolves LyricsPlus, Better Lyrics, LrcMux, Karalyr, LiriQo, Lyrica, Apple Music, YRC/QRC, AMLL, and LRCLIB. Resolved lyrics are cached locally under %AppData%\\Mint\\lyrics so repeat listens load instantly.',
  },
  {
    id: 'platforms',
    question: 'Where is Mint available? Are mobile versions coming?',
    answer:
      `Mint ${SITE_CONFIG.version} is available on desktop for Windows 10 & 11 (x64), macOS 12+ (Apple Silicon), and Linux x86_64 (AppImage and .deb). Windows is the tuned, fully supported build; macOS and Linux ship as previews where local files, YouTube Music, and SoundCloud work natively (while Spotify’s in-app player, full Apple Music playback, and TIDAL await Widevine support). Mobile apps for iOS and Android are already in development.`,
  },
  {
    id: 'updates',
    question: 'How do updates work?',
    answer:
      'Mint checks for a new version a few seconds after it opens and from Settings → Account → Updates. Updates are downloaded from GitHub, signed, and verified by Mint before installing. On Windows the installer closes Mint, updates it and opens it again; your library, playlists and accounts are kept.',
  },
  {
    id: 'privacy',
    question: 'How are my account tokens stored?',
    answer:
      'Desktop session refresh tokens are sealed with Windows DPAPI inside the local backend and are never persisted in browser localStorage. All local IPC traffic between the UI and sidecar requires a per-session authentication token.',
  },
];

const openId = ref<string | null>(faqs[0]?.id ?? null);

function toggle(id: string): void {
  const expanded = openId.value !== id;
  openId.value = expanded ? id : null;
  trackFaqToggled(id, 'support', expanded);
}
</script>

<template>
  <div class="mx-auto max-w-[1040px] px-5 py-20 sm:px-6 sm:py-24">
    <header class="max-w-[620px]">
      <p class="font-mono text-xs text-muted">Support &amp; FAQ</p>
      <h1 class="hero-text-shadow mt-3 text-4xl font-semibold tracking-[-0.035em] text-fg sm:text-5xl">
        Questions, answered plainly.
      </h1>
      <p class="mt-4 text-base leading-relaxed text-muted sm:text-lg">
        Straight answers about playback, supported streaming services, and privacy.
      </p>
    </header>

    <!-- FAQ Accordion -->
    <section class="clear-glass mt-12 divide-y divide-white/[0.06] rounded-[24px] px-6 py-2 sm:px-8">
      <div
        v-for="item in faqs"
        :key="item.id"
      >
        <button
          type="button"
          class="flex w-full items-center justify-between gap-4 py-5 text-left"
          :aria-expanded="openId === item.id"
          :aria-controls="`faq-${item.id}`"
          @click="toggle(item.id)"
        >
          <span class="text-base font-medium text-fg">{{ item.question }}</span>
          <PhCaretDown
            :size="16"
            class="shrink-0 text-muted transition-transform duration-200"
            :class="openId === item.id ? 'rotate-180 text-fg' : ''"
          />
        </button>

        <div
          :id="`faq-${item.id}`"
          class="faq-collapse"
          :class="{ 'is-open': openId === item.id }"
          :aria-hidden="openId !== item.id"
        >
          <div class="overflow-hidden">
            <p class="pb-6 pr-8 text-sm leading-relaxed text-muted">
              {{ item.answer }}
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- Community / Issue Links -->
    <section class="mt-8 grid gap-6 sm:grid-cols-2">
      <a
        :href="SITE_CONFIG.links.githubIssues"
        target="_blank"
        rel="noopener noreferrer"
        class="clear-glass group flex items-start justify-between rounded-[22px] p-6 transition-transform duration-200 hover:-translate-y-0.5"
        @click="trackOutboundLink('github_issues', 'support_page', SITE_CONFIG.links.githubIssues)"
      >
        <div>
          <h2 class="text-base font-semibold text-fg">Report a Bug</h2>
          <p class="mt-1.5 text-sm leading-relaxed text-muted">
            Open an issue on GitHub for audio glitches, provider bugs, or layout feedback.
          </p>
        </div>
        <PhArrowUpRight :size="18" class="shrink-0 text-muted transition-colors group-hover:text-fg" />
      </a>

      <a
        :href="SITE_CONFIG.links.discordInvite"
        target="_blank"
        rel="noopener noreferrer"
        class="clear-glass group flex items-start justify-between rounded-[22px] p-6 transition-transform duration-200 hover:-translate-y-0.5"
        @click="trackOutboundLink('discord', 'support_page', SITE_CONFIG.links.discordInvite)"
      >
        <div>
          <h2 class="inline-flex items-center gap-2 text-base font-semibold text-fg">
            <PhDiscordLogo :size="18" weight="fill" class="text-fg" />
            <span>Join Discord</span>
          </h2>
          <p class="mt-1.5 text-sm leading-relaxed text-muted">
            Chat with other listeners, share DSP presets, and preview upcoming builds.
          </p>
          <p class="mt-2 font-mono text-xs text-subtle transition-colors group-hover:text-fg">
            discord.gg/FauVMksD
          </p>
        </div>
        <PhArrowUpRight :size="18" class="shrink-0 text-muted transition-colors group-hover:text-fg" />
      </a>
    </section>

    <p class="mt-10 text-xs text-subtle">
      Looking for our data and security commitments?
      <RouterLink to="/privacy" class="text-fg underline underline-offset-4 hover:text-accent">
        Read the Privacy Policy
      </RouterLink>.
    </p>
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
