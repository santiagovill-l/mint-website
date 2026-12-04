<script setup lang="ts">
interface ReleaseEntry {
  version: string;
  date: string;
  summary: string;
  changes: {
    group: 'New' | 'Improved' | 'Security';
    items: string[];
  }[];
}

const releases: ReleaseEntry[] = [
  {
    version: '0.2.3',
    date: '2026-12-04',
    summary: 'A quick sign-in fix. Installed copies of 0.2.2 update to it on their own.',
    changes: [
      {
        group: 'Improved',
        items: [
          'When Mint emails a confirmation code, the sign-in screen now asks for it, and can send a new one.',
          'Signing in with an address that is not confirmed yet asks for the code instead of reporting a wrong password.',
        ],
      },
    ],
  },
  {
    version: '0.2.2',
    date: '2026-12-03',
    summary: 'A new installer, Listen Together and a big round of audio work. Installed copies update to it on their own.',
    changes: [
      {
        group: 'New',
        items: [
          'Mint Setup: a new branded installer window for Windows.',
          'Listen Together: start a room and listen in sync with friends.',
          'Smart playlists built from rules and moods, plus a history of changes for each playlist.',
          'Apple Music plays through Mint’s own audio engine, so EQ, normalization and Audio Labs apply to it too.',
          'Audio Labs: multiband compressor, binaural headphone rendering and a radio sound effect.',
          'Windows taskbar playback buttons, jump list and track notifications.',
        ],
      },
      {
        group: 'Improved',
        items: [
          'AutoMix plans smoother transitions from each track’s tempo and energy.',
          'Reworked audio settings, a quick volume menu, custom CSS, settings import/export and a diagnostics page.',
          'Home loads more reliably, and the tray menu is narrower.',
        ],
      },
    ],
  },
  {
    version: '0.2.1',
    date: '2026-12-02',
    summary: 'A small fix release. Installed copies of 0.2.0 update to it on their own.',
    changes: [
      {
        group: 'Improved',
        items: [
          'Home and New no longer stay on loading placeholders when something fails at startup; they explain what went wrong and offer Try again.',
          'The onboarding startup music plays again.',
        ],
      },
    ],
  },
  {
    version: '0.2.0',
    date: '2026-12-02',
    summary: 'The first installable Mint on Tauri: a lighter native shell for Windows, preview builds for macOS and Linux, and signed automatic updates.',
    changes: [
      {
        group: 'New',
        items: [
          'Tauri 2 desktop shell with a custom bilingual (Spanish/English) Windows installer that installs per user and fetches WebView2 when missing.',
          'Signed automatic updates: Mint checks on launch and from Settings → Account → Updates, verifies each package, and restarts into the new version.',
          'Preview builds for macOS (Apple Silicon .dmg) and Linux (AppImage and .deb) with Keychain / Secret Service credential storage, Now Playing and MPRIS media controls.',
          'Windows media keys and the volume-flyout media card through System Media Transport Controls.',
          'Play intent preload: hovering a song for a moment prepares it, so playback starts on click.',
        ],
      },
      {
        group: 'Improved',
        items: [
          'SoundCloud starts in under a second, even for two-hour mixes, by reading only the fragment index of each HLS segment.',
          'YouTube Music and Apple Music artist pages load their profile and top songs in parallel and prefetch on hover.',
          'Discord Rich Presence no longer probes absent pipes every cycle and backs off while Discord is closed.',
          'Lyrics fall back to the secondary LyricsPlus server immediately during an outage instead of retrying every song.',
        ],
      },
      {
        group: 'Security',
        items: [
          'Update packages are verified against Mint’s minisign public key before anything is installed.',
          'The desktop shell keeps the same token-authenticated loopback bridge (MINT-01) and native credential sealing (MINT-02) on every platform.',
        ],
      },
    ],
  },
  {
    version: '0.1.1',
    date: '2026-11-26',
    summary: 'Mint Nova layout, Dynamic Floating Island player, curated transparent miniplayers, and Profile Studio.',
    changes: [
      {
        group: 'New',
        items: [
          'Mint Nova desktop layout with a suspended glass sidebar and centered Floating Island player (Dot, Compact, and Expanded states).',
          'Curated transparent Miniplayer simplified to three focused skins: Square, Compact LCD, and Floating Island.',
          'Profile Studio with custom header banners, avatars, bio, and interactive listening widgets synced via Supabase.',
          'Home Mix & Smart Recommendations combining local tracks and streaming catalogs.',
        ],
      },
      {
        group: 'Improved',
        items: [
          'Solarium immersive mode with full-window artwork framing and compact centered transport dock.',
          'Left-aligned karaoke lyrics transcript with pause-on-scroll and instrumental rest indicators.',
          'AutoMix SQLite SHA-256 cache for faster background BPM and intro-gate analysis.',
        ],
      },
      {
        group: 'Security',
        items: [
          'MINT-01: Mandatory X-Mint-Bridge-Token authentication on all private loopback HTTP endpoints.',
          'MINT-02: Supabase refresh tokens sealed with Windows DPAPI in the native backend instead of renderer storage.',
        ],
      },
    ],
  },
  {
    version: '0.1.0',
    date: '2026-10-14',
    summary: 'Initial Windows release with native .NET 10 ManagedBass audio engine and universal multi-source queue.',
    changes: [
      {
        group: 'New',
        items: [
          'Native .NET 10 headless sidecar with ManagedBass 32-bit float DSP chain (BS.1770 −14 LUFS, Biquad EQ, Compressor, True-Peak Limiter).',
          'Universal playback queue supporting Local files (TagLibSharp), Spotify, Apple Music, YouTube Music, and SoundCloud.',
          'Hierarchical lyrics resolver supporting embedded ID3v2 SYLT, Apple Music, YRC/QRC, AMLL, and LRCLIB.',
          'Discord Rich Presence over local RPC named pipe.',
        ],
      },
    ],
  },
];
</script>

<template>
  <div class="mx-auto max-w-[1040px] px-5 py-20 sm:px-6 sm:py-24">
    <header class="max-w-[620px]">
      <p class="font-mono text-xs text-muted">Changelog</p>
      <h1 class="hero-text-shadow mt-3 text-4xl font-semibold tracking-[-0.035em] text-fg sm:text-5xl">
        Release notes.
      </h1>
      <p class="mt-4 text-base leading-relaxed text-muted sm:text-lg">
        Every update to Mint’s audio engine, interface layouts, and security architecture.
      </p>
    </header>

    <div class="mt-12 space-y-6">
      <article
        v-for="release in releases"
        :key="release.version"
        class="clear-glass grid gap-6 rounded-[24px] p-6 sm:p-8 md:grid-cols-12 md:gap-10"
      >
        <div class="md:col-span-3">
          <p class="font-mono text-lg font-semibold tabular-nums text-fg">
            v{{ release.version }}
          </p>
          <time
            :datetime="release.date"
            class="mt-1 block font-mono text-xs tabular-nums text-subtle"
          >
            {{ release.date }}
          </time>
        </div>

        <div class="space-y-8 md:col-span-9">
          <p class="text-base leading-relaxed text-fg">
            {{ release.summary }}
          </p>

          <div
            v-for="section in release.changes"
            :key="section.group"
            class="space-y-3"
          >
            <h2 class="font-mono text-xs font-medium tracking-wide text-muted uppercase">
              {{ section.group }}
            </h2>
            <ul class="space-y-2.5 text-sm leading-relaxed text-muted">
              <li
                v-for="item in section.items"
                :key="item"
                class="flex items-start gap-3"
              >
                <span class="mt-2 h-1 w-1 shrink-0 rounded-full bg-subtle" aria-hidden="true" />
                <span>{{ item }}</span>
              </li>
            </ul>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>
