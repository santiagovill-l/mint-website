<script setup lang="ts">
import {
  PhArrowRight,
  PhCheck,
  PhDownloadSimple,
  PhShieldCheck,
} from '@phosphor-icons/vue';
import RealMintShowcase from '@/components/RealMintShowcase.vue';
import NativePlatformsSection from '@/components/NativePlatformsSection.vue';
import RealLyricsStudio from '@/components/RealLyricsStudio.vue';
import RealFloatingIslandDemo from '@/components/RealFloatingIslandDemo.vue';
import SoundEqualizerSection from '@/components/SoundEqualizerSection.vue';
import SolariumPreviewSection from '@/components/SolariumPreviewSection.vue';
import HomeFaqSection from '@/components/HomeFaqSection.vue';
import { SITE_CONFIG } from '@/config/site';
import { useDetectedPlatform } from '@/composables/useDetectedPlatform';
import { trackCtaClicked, trackDownloadStarted } from '@/utils/posthog';

/** The hero offers the visitor's own build; phones and unknown systems go to the download page. */
const { platform, primary, primaryName, matched } = useDetectedPlatform();

const privacyGuarantees = [
  'Native playback for every service',
  'Free forever, with zero ads',
  'Credentials encrypted locally on your device',
  'Your music and cache stay on your device',
];
</script>

<template>
  <div>
    <!-- Hero (Dark-only, WebGL2 Mint ambient backdrop, CLEAR borderless glass) -->
    <section class="mx-auto max-w-[1040px] px-5 pb-12 pt-16 text-center sm:px-6 sm:pt-22">
      <p class="mb-4 font-mono text-[11.5px] font-medium tracking-[0.14em] text-fg/65 uppercase">
        Mint · High-Fidelity Music Player
      </p>

      <h1
        class="hero-text-shadow mx-auto max-w-[820px] text-[42px] font-bold leading-[1.04] tracking-[-0.035em] text-fg sm:text-[66px]"
      >
        Every platform, played natively.
      </h1>

      <p class="mx-auto mt-5 max-w-[560px] text-base leading-relaxed text-muted sm:text-[17px]">
        Local files, Spotify, Apple Music, TIDAL, YouTube Music, and SoundCloud in one clean
        desktop player.
      </p>

      <div class="mt-8 flex flex-wrap items-center justify-center gap-3">
        <a
          v-if="matched"
          :href="SITE_CONFIG.links.downloadFile(primary.id)"
          class="inline-flex h-11 items-center gap-2 rounded-full bg-btn-primary-bg px-6 text-sm font-semibold text-btn-primary-fg transition-colors hover:bg-btn-primary-hover"
          @click="trackDownloadStarted({ item: primary, source: 'home_hero', detectedPlatform: platform })"
        >
          <PhDownloadSimple :size="16" weight="bold" />
          <span>Download for {{ primaryName }}</span>
        </a>
        <RouterLink
          v-else
          to="/download"
          class="inline-flex h-11 items-center gap-2 rounded-full bg-btn-primary-bg px-6 text-sm font-semibold text-btn-primary-fg transition-colors hover:bg-btn-primary-hover"
          @click="trackCtaClicked('download_mint', 'home_hero', '/download')"
        >
          <PhDownloadSimple :size="16" weight="bold" />
          <span>Download Mint</span>
        </RouterLink>

        <RouterLink
          to="/features"
          class="clear-glass-pill inline-flex h-11 items-center gap-1.5 rounded-full px-5 text-sm font-semibold text-fg"
          @click="trackCtaClicked('explore_features', 'home_hero', '/features')"
        >
          <span>Explore Features</span>
          <PhArrowRight :size="14" />
        </RouterLink>
      </div>

      <p class="mt-4 font-mono text-[11px] tabular-nums text-subtle">
        <template v-if="matched">
          v{{ SITE_CONFIG.version }} · {{ primary.size }} ·
          <RouterLink to="/download" class="underline-offset-2 transition-colors hover:text-fg hover:underline">
            Other platforms
          </RouterLink>
        </template>
        <template v-else>Multi-Platform · Own Audio Engine · Real-Time Lyrics &amp; Zero Ads</template>
      </p>
    </section>

    <!-- 1. Real Mint App Showcase (captured from web/) + WebGL Motion Control -->
    <section class="px-5 pb-24 sm:px-6">
      <RealMintShowcase />
    </section>

    <!-- 2. Native Playback Per Platform (Explicit contrast against YT Music proxying) -->
    <section class="mx-auto max-w-[1040px] px-5 py-16 sm:px-6 sm:py-20">
      <NativePlatformsSection />
    </section>

    <!-- 3. Real-Time Lyrics + Live Settings (LyricsPanel.vue + LyricsSection.vue fidelity) -->
    <section class="mx-auto max-w-[1040px] px-5 py-16 sm:px-6 sm:py-20">
      <div class="mb-8 max-w-[600px]">
        <p class="font-mono text-xs text-accent-text">Live Lyrics</p>
        <h2 class="hero-text-shadow mt-2.5 text-3xl font-semibold tracking-[-0.03em] text-fg sm:text-4xl">
          Synced down to the syllable.
        </h2>
        <p class="mt-2.5 text-sm leading-relaxed text-muted sm:text-base">
          Real-time karaoke timing, instrumental breaks, and instant styling.
        </p>
      </div>

      <RealLyricsStudio />
    </section>

    <!-- 4. Supaste-style Uncluttered Clear Glass Floating Island Sandbox -->
    <section class="mx-auto max-w-[1040px] px-5 py-16 sm:px-6 sm:py-20">
      <RealFloatingIslandDemo />
    </section>

    <!-- 5. Interactive Sound & Equalizer Section -->
    <section class="mx-auto max-w-[1040px] px-5 py-16 sm:px-6 sm:py-20">
      <SoundEqualizerSection />
    </section>

    <!-- 6. Solarium Immersive Mini-Preview -->
    <section class="mx-auto max-w-[1040px] px-5 py-16 sm:px-6 sm:py-20">
      <SolariumPreviewSection />
    </section>

    <!-- 7. Quick Pre-Download FAQ -->
    <section class="mx-auto max-w-[1040px] px-5 py-16 sm:px-6 sm:py-20">
      <HomeFaqSection />
    </section>

    <!-- 8. Floating CLEAR Glass Privacy & Closing CTA -->
    <section class="mx-auto max-w-[1040px] px-5 pb-8 pt-6 sm:px-6">
      <div class="clear-glass rounded-[28px] p-7 sm:p-10">
        <div class="grid gap-10 md:grid-cols-12 md:items-center">
          <div class="md:col-span-6">
            <div class="flex items-center gap-3">
              <img
                src="/brand/mint-app.svg"
                alt="Mint application icon"
                width="48"
                height="48"
                class="h-12 w-12 rounded-xl"
              />
              <div>
                <p class="text-xl font-bold tracking-[-0.025em] text-fg">
                  Built for long listening sessions.
                </p>
                <p class="text-xs text-muted">
                  Free for Windows, macOS &amp; Linux.
                </p>
              </div>
            </div>

            <div class="mt-6 flex flex-wrap items-center gap-3">
              <RouterLink
                to="/download"
                class="inline-flex h-11 items-center gap-2 rounded-full bg-btn-primary-bg px-6 text-sm font-semibold text-btn-primary-fg transition-colors hover:bg-btn-primary-hover"
                @click="trackCtaClicked('download_closing', 'home_closing', '/download')"
              >
                <PhDownloadSimple :size="16" weight="bold" />
                <span>Download Mint {{ SITE_CONFIG.version }}</span>
              </RouterLink>

              <RouterLink
                to="/changelog"
                class="clear-glass-pill inline-flex h-11 items-center rounded-full px-5 text-sm font-semibold text-fg"
                @click="trackCtaClicked('changelog_closing', 'home_closing', '/changelog')"
              >
                Changelog
              </RouterLink>
            </div>
          </div>

          <div class="md:col-span-6">
            <div class="flex items-center gap-2 text-xs font-semibold text-muted">
              <PhShieldCheck :size="15" class="text-fg" />
              <span>Built for privacy</span>
            </div>
            <ul class="mt-4 space-y-2.5">
              <li
                v-for="item in privacyGuarantees"
                :key="item"
                class="flex items-center gap-2.5 text-sm text-fg"
              >
                <PhCheck :size="14" class="shrink-0 text-accent-text" />
                <span>{{ item }}</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
