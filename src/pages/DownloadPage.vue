<script setup lang="ts">
import { ref } from 'vue';
import { PhArrowUpRight, PhCheck, PhCopy, PhDownloadSimple, PhWindowsLogo } from '@phosphor-icons/vue';
import { SITE_CONFIG } from '@/config/site';

const copied = ref(false);

async function copyChecksum(): Promise<void> {
  try {
    await navigator.clipboard.writeText(SITE_CONFIG.sha256);
    copied.value = true;
    window.setTimeout(() => {
      copied.value = false;
    }, 2000);
  } catch {
    // Clipboard unavailable in restricted contexts
  }
}

const requirements = [
  { label: 'Operating System', value: 'Windows 10 (1903+) or Windows 11, 64-bit' },
  { label: 'Architecture', value: 'x64 (AMD64 / Intel 64)' },
  { label: 'Audio Output', value: 'WASAPI Shared or Exclusive DAC / Audio Interface' },
  { label: 'Storage', value: '~220 MB installed (excluding local music library)' },
  { label: 'DRM Support', value: 'Widevine CDM bundled via CastLabs Electron 45' },
  { label: 'Runtime', value: 'Self-contained .NET 10 sidecar (no separate install required)' },
];
</script>

<template>
  <div class="mx-auto max-w-[1040px] px-5 py-20 sm:px-6 sm:py-24">
    <header class="max-w-[620px]">
      <p class="font-mono text-xs text-muted">Download</p>
      <h1 class="hero-text-shadow mt-3 text-4xl font-semibold tracking-[-0.035em] text-fg sm:text-5xl">
        Get Mint for Windows.
      </h1>
      <p class="mt-4 text-base leading-relaxed text-muted sm:text-lg">
        Everything is bundled in a single desktop installer — including the native .NET 10
        ManagedBass audio engine and Widevine CDM support.
      </p>
    </header>

    <!-- Primary Download Panel -->
    <section class="clear-glass mt-12 rounded-[26px] p-6 sm:p-10">
      <div class="flex flex-col justify-between gap-8 md:flex-row md:items-center">
        <div>
          <div class="inline-flex items-center gap-2 text-xs font-medium text-muted">
            <PhWindowsLogo :size="16" weight="fill" />
            <span>{{ SITE_CONFIG.platformLabel }}</span>
          </div>
          <h2 class="mt-2 text-2xl font-semibold tracking-[-0.02em] text-fg">
            Mint {{ SITE_CONFIG.version }}
          </h2>
          <p class="mt-1 font-mono text-xs tabular-nums text-subtle">
            {{ SITE_CONFIG.installerFileName }} · {{ SITE_CONFIG.installerSize }} ·
            {{ SITE_CONFIG.releaseDate }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <a
            :href="SITE_CONFIG.links.downloadDirect"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex h-11 items-center gap-2 rounded-full bg-btn-primary-bg px-6 text-sm font-medium text-btn-primary-fg transition-colors hover:bg-btn-primary-hover"
          >
            <PhDownloadSimple :size="16" weight="bold" />
            <span>Download Installer (.exe)</span>
          </a>

          <a
            :href="SITE_CONFIG.links.githubReleases"
            target="_blank"
            rel="noopener noreferrer"
            class="clear-glass-pill inline-flex h-11 items-center gap-1.5 rounded-full px-5 text-sm font-medium text-fg"
          >
            <span>All Releases</span>
            <PhArrowUpRight :size="15" />
          </a>
        </div>
      </div>

      <!-- SHA-256 verification -->
      <div class="clear-divider mt-8 pt-6">
        <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div class="min-w-0">
            <p class="text-xs font-medium text-muted">SHA-256 Checksum</p>
            <p class="mt-1 truncate font-mono text-xs tabular-nums text-subtle">
              {{ SITE_CONFIG.sha256 }}
            </p>
          </div>
          <button
            type="button"
            class="clear-glass-pill inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-fg"
            @click="copyChecksum"
          >
            <PhCheck v-if="copied" :size="13" />
            <PhCopy v-else :size="13" />
            <span>{{ copied ? 'Copied' : 'Copy SHA-256' }}</span>
          </button>
        </div>
      </div>
    </section>

    <!-- System Requirements -->
    <section class="mt-12 clear-glass rounded-[24px] p-6 sm:p-8">
      <h2 class="text-xl font-semibold tracking-[-0.02em] text-fg">System Requirements</h2>

      <dl class="mt-6 divide-y divide-white/[0.06]">
        <div
          v-for="req in requirements"
          :key="req.label"
          class="grid gap-1.5 py-4 sm:grid-cols-12 sm:gap-6"
        >
          <dt class="text-xs font-medium text-subtle sm:col-span-4">{{ req.label }}</dt>
          <dd class="text-sm text-fg sm:col-span-8">{{ req.value }}</dd>
        </div>
      </dl>
    </section>

    <!-- Install Note -->
    <section class="mt-8 clear-glass rounded-[22px] p-6 sm:p-8">
      <div class="max-w-[660px] space-y-3 text-sm leading-relaxed text-muted">
        <h2 class="text-base font-semibold text-fg">Windows SmartScreen Note</h2>
        <p>
          Mint is distributed directly through GitHub Releases. Until the installer builds reputation
          with Microsoft Defender SmartScreen, Windows may display an unrecognized app prompt. You
          can verify the installer's SHA-256 checksum against the release notes before running it.
        </p>
        <p>
          Looking for what changed in this build?
          <RouterLink to="/changelog" class="text-fg underline underline-offset-4 hover:text-accent">
            View the changelog
          </RouterLink>
          or visit
          <RouterLink to="/support" class="text-fg underline underline-offset-4 hover:text-accent">
            Support &amp; FAQ
          </RouterLink>.
        </p>
      </div>
    </section>
  </div>
</template>
