<script setup lang="ts">
import { computed, ref, type Component } from 'vue';
import {
  PhAppleLogo,
  PhArrowUpRight,
  PhArrowsClockwise,
  PhCheck,
  PhCopy,
  PhDesktop,
  PhDownloadSimple,
  PhInfo,
  PhLinuxLogo,
  PhWindowsLogo,
} from '@phosphor-icons/vue';
import { SITE_CONFIG, type SiteDownload } from '@/config/site';
import { useDetectedPlatform } from '@/composables/useDetectedPlatform';
import {
  trackChecksumCopied,
  trackDownloadStarted,
  trackOutboundLink,
} from '@/utils/posthog';

const icons: Record<SiteDownload['id'], Component> = {
  windows: PhWindowsLogo,
  macos: PhAppleLogo,
  'linux-appimage': PhLinuxLogo,
  'linux-deb': PhLinuxLogo,
};

/** The visitor's system goes first; Windows when it cannot be told. */
const { platform, intelMac, primary } = useDetectedPlatform();
const others = computed(() => SITE_CONFIG.downloads.filter((item) => item.id !== primary.value.id));

const copiedId = ref<string | null>(null);
async function copyChecksum(item: SiteDownload): Promise<void> {
  try {
    await navigator.clipboard.writeText(item.sha256);
    copiedId.value = item.id;
    trackChecksumCopied(item);
    window.setTimeout(() => {
      if (copiedId.value === item.id) copiedId.value = null;
    }, 2000);
  } catch {
    // Clipboard unavailable in restricted contexts
  }
}

const appImageName = SITE_CONFIG.downloads.find((item) => item.id === 'linux-appimage')!.fileName;

const requirements = [
  { label: 'Windows', value: 'Windows 10 (1903+) or Windows 11, x64. Installs per user, no administrator rights.' },
  { label: 'macOS', value: 'macOS 12 Monterey or later on Apple Silicon (M1 and newer). Preview build.' },
  { label: 'Linux', value: 'x86_64 with WebKitGTK 4.1 (Ubuntu 22.04+, Fedora 38+ or equivalent). Preview build.' },
  { label: 'Web Runtime', value: 'Microsoft Edge WebView2 on Windows — downloaded by the installer if missing.' },
  { label: 'Audio Engine', value: 'Self-contained .NET 10 + ManagedBass sidecar. No separate runtime to install.' },
  { label: 'Storage', value: '~200 MB installed (excluding your local music library).' },
];
</script>

<template>
  <div class="mx-auto max-w-[1040px] px-5 py-20 sm:px-6 sm:py-24">
    <header class="max-w-[640px]">
      <p class="font-mono text-xs text-muted">Download · v{{ primary.version }}</p>
      <h1 class="hero-text-shadow mt-3 text-4xl font-semibold tracking-[-0.035em] text-fg sm:text-5xl">
        Get Mint.
      </h1>
      <p class="mt-4 text-base leading-relaxed text-muted sm:text-lg">
        One installer with everything inside — the native .NET 10 ManagedBass audio engine, the
        interface and its tray, miniplayer and Floating Island. Mint keeps itself up to date.
      </p>
    </header>

    <p
      v-if="platform === 'mobile'"
      class="clear-glass-inner mt-10 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs text-muted"
    >
      <PhDesktop :size="15" />
      <span>Mint is a desktop app. Open this page on your computer to install it.</span>
    </p>
    <p
      v-else-if="intelMac"
      class="clear-glass-inner mt-10 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs text-muted"
    >
      <PhInfo :size="15" />
      <span>This Mac reports an Intel processor. The macOS build needs Apple Silicon (M1 or newer).</span>
    </p>

    <!-- Primary download: the visitor's platform -->
    <section
      class="clear-glass rounded-[26px] p-6 sm:p-10"
      :class="platform === 'mobile' || intelMac ? 'mt-4' : 'mt-12'"
    >
      <div class="flex flex-col justify-between gap-8 md:flex-row md:items-center">
        <div>
          <div class="inline-flex items-center gap-2 text-xs font-medium text-muted">
            <component :is="icons[primary.id]" :size="16" weight="fill" />
            <span>{{ primary.requirement }}</span>
            <span
              v-if="primary.preview"
              class="rounded-full border border-white/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide text-subtle"
            >Preview</span>
          </div>
          <h2 class="mt-2 text-2xl font-semibold tracking-[-0.02em] text-fg">
            Mint {{ primary.version }} for {{ primary.platform }}
          </h2>
          <p class="mt-1 font-mono text-xs tabular-nums text-subtle">
            {{ primary.fileName }} · {{ primary.size }} · {{ primary.releaseDate }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <a
            :href="SITE_CONFIG.links.downloadFile(primary.id)"
            class="inline-flex h-11 items-center gap-2 rounded-full bg-btn-primary-bg px-6 text-sm font-medium text-btn-primary-fg transition-opacity hover:opacity-90"
            @click="trackDownloadStarted({ item: primary, source: 'download_primary', detectedPlatform: platform })"
          >
            <PhDownloadSimple :size="16" weight="bold" />
            <span>Download for {{ primary.platform }}</span>
          </a>
          <a
            :href="SITE_CONFIG.links.githubReleases"
            target="_blank"
            rel="noopener"
            class="clear-glass-pill inline-flex h-11 items-center gap-1.5 rounded-full px-5 text-sm font-medium text-fg"
            @click="trackOutboundLink('github_releases', 'download_primary', SITE_CONFIG.links.githubReleases)"
          >
            <span>All Releases</span>
            <PhArrowUpRight :size="15" />
          </a>
        </div>
      </div>

      <div class="clear-divider mt-8 pt-6">
        <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div class="min-w-0">
            <p class="text-xs font-medium text-muted">SHA-256 Checksum</p>
            <p class="mt-1 truncate font-mono text-xs tabular-nums text-subtle">{{ primary.sha256 }}</p>
          </div>
          <button
            type="button"
            class="clear-glass-pill inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-fg"
            @click="copyChecksum(primary)"
          >
            <PhCheck v-if="copiedId === primary.id" :size="13" />
            <PhCopy v-else :size="13" />
            <span>{{ copiedId === primary.id ? 'Copied' : 'Copy SHA-256' }}</span>
          </button>
        </div>
      </div>
    </section>

    <!-- Other platforms -->
    <section class="mt-6 grid gap-4 md:grid-cols-3">
      <article
        v-for="item in others"
        :key="item.id"
        class="clear-glass flex flex-col justify-between gap-5 rounded-[22px] p-6"
      >
        <div>
          <div class="flex items-center gap-2 text-fg">
            <component :is="icons[item.id]" :size="18" weight="fill" />
            <h3 class="text-sm font-semibold">{{ item.platform }}</h3>
            <span
              v-if="item.preview"
              class="rounded-full border border-white/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide text-subtle"
            >Preview</span>
          </div>
          <p class="mt-2 text-xs text-muted">{{ item.requirement }}</p>
          <p class="mt-1 font-mono text-[11px] tabular-nums text-subtle">{{ item.fileName }} · {{ item.size }}</p>
        </div>
        <div class="flex items-center gap-2">
          <a
            :href="SITE_CONFIG.links.downloadFile(item.id)"
            class="clear-glass-pill inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-medium text-fg"
            @click="trackDownloadStarted({ item, source: 'download_other', detectedPlatform: platform })"
          >
            <PhDownloadSimple :size="14" weight="bold" />
            <span>Download</span>
          </a>
          <button
            type="button"
            class="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs text-muted transition-colors hover:text-fg"
            :title="item.sha256"
            @click="copyChecksum(item)"
          >
            <PhCheck v-if="copiedId === item.id" :size="13" />
            <PhCopy v-else :size="13" />
            <span>{{ copiedId === item.id ? 'Copied' : 'SHA-256' }}</span>
          </button>
        </div>
      </article>
    </section>

    <!-- Automatic updates -->
    <section class="mt-12 clear-glass rounded-[24px] p-6 sm:p-8">
      <div class="flex items-start gap-4">
        <PhArrowsClockwise :size="20" class="mt-0.5 shrink-0 text-muted" />
        <div class="max-w-[680px] space-y-2 text-sm leading-relaxed text-muted">
          <h2 class="text-base font-semibold text-fg">Updates install themselves</h2>
          <p>
            Mint checks for a new version a few seconds after it opens, and whenever you ask from
            <span class="text-fg">Settings → Account → Updates</span>. Every update is signed, and Mint
            verifies that signature before installing anything. Your library, playlists and accounts
            stay where they are.
          </p>
        </div>
      </div>
    </section>

    <!-- System Requirements -->
    <section class="mt-8 clear-glass rounded-[24px] p-6 sm:p-8">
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

    <!-- First launch notes -->
    <section class="mt-8 clear-glass rounded-[22px] p-6 sm:p-8">
      <div class="max-w-[680px] space-y-4 text-sm leading-relaxed text-muted">
        <h2 class="text-base font-semibold text-fg">First launch</h2>
        <p>
          <span class="text-fg">Windows.</span> Until the installer builds reputation with Microsoft
          Defender SmartScreen, Windows may show “Windows protected your PC”. Choose
          <span class="text-fg">More info → Run anyway</span>. You can compare the SHA-256 checksum
          above with the one on the release page first.
        </p>
        <p>
          <span class="text-fg">macOS.</span> The preview build is not notarized yet. The first time,
          open <span class="text-fg">System Settings → Privacy &amp; Security</span> and choose
          <span class="text-fg">Open Anyway</span>.
        </p>
        <p>
          <span class="text-fg">Linux.</span> Mark the AppImage as executable
          (<code class="font-mono text-xs text-fg">chmod +x {{ appImageName }}</code>)
          or install the .deb package.
        </p>
        <p>
          On macOS and Linux the system web view has no Widevine, so Spotify’s in-app player, full
          Apple Music playback, and TIDAL are not available there yet. Local files, YouTube Music
          and SoundCloud work everywhere.
        </p>
        <p>
          Looking for what changed?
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
