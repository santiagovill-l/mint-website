<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  PhAppleLogo,
  PhAppWindow,
  PhArrowRight,
  PhCheck,
  PhCpu,
  PhDiscordLogo,
  PhDownloadSimple,
  PhFaders,
  PhGauge,
  PhLightning,
  PhLockKey,
  PhMusicNotes,
  PhPause,
  PhPlay,
  PhQueue,
  PhShieldCheck,
  PhShuffle,
  PhSkipBack,
  PhSkipForward,
  PhSlidersHorizontal,
  PhSoundcloudLogo,
  PhSparkle,
  PhSpeakerHigh,
  PhSpotifyLogo,
  PhUserCircle,
  PhVinylRecord,
  PhWaveform,
  PhYoutubeLogo,
} from '@phosphor-icons/vue';
import { MINT_TRACKS, useAmbientArt } from '@/composables/useAmbientArt';
import { SITE_CONFIG } from '@/config/site';

const { setActiveTrack } = useAmbientArt();

const sectionAnchors = [
  { id: 'audio-engine', label: 'Audio Engine', icon: PhWaveform },
  { id: 'automix', label: 'AutoMix', icon: PhShuffle },
  { id: 'unified-library', label: 'Unified Library', icon: PhQueue },
  { id: 'desktop-surfaces', label: 'Miniplayers', icon: PhAppWindow },
  { id: 'lyrics-engine', label: 'Lyrics Cascade', icon: PhMusicNotes },
  { id: 'specs', label: 'Architecture & Specs', icon: PhCpu },
];

/* --------------------------------------------------------------------------
 * 1. Interactive 32-bit Float DSP Signal Chain
 * -------------------------------------------------------------------------- */
interface DspStage {
  id: string;
  step: string;
  name: string;
  short: string;
  precision: string;
  summary: string;
  details: string[];
}

const dspStages: DspStage[] = [
  {
    id: 'decoder',
    step: '01',
    name: 'Native Decode',
    short: 'PCM Float',
    precision: '32-bit float',
    summary:
      'Local files (FLAC, ALAC, WAV, MP3, Opus) decode directly inside the .NET 10 ManagedBass sidecar—never routed through Chromium WebAudio.',
    details: [
      'Shared BASS device with BassFlags.Float channels',
      'TagLibSharp metadata + embedded ID3v2 SYLT/USLT extraction',
      'Zero browser tab throttling when minimized to tray',
    ],
  },
  {
    id: 'gain',
    step: '02',
    name: 'R128 Loudness',
    short: '-14 LUFS',
    precision: 'BS.1770-4',
    summary:
      'Per-track loudness normalization keeps quiet acoustic recordings and brickwalled masters balanced at a consistent -14 LUFS target.',
    details: [
      'Smooth gain staging before EQ to preserve headroom',
      'Eliminates jarring volume jumps across mixed providers',
      'Instant bypass when bit-perfect purist mode is active',
    ],
  },
  {
    id: 'eq',
    step: '03',
    name: 'Biquad EQ',
    short: '10-Band',
    precision: 'Zero-latency',
    summary:
      'Precision peaking and shelving biquad filters run directly on the float mix thread with click-free coefficient interpolation.',
    details: [
      '10 bands from 32 Hz sub-bass to 16 kHz air',
      'Reorderable DSP filter rack (Bass, Warmth, Vocal, Studio)',
      'Instant A/B preset switching without buffer underruns',
    ],
  },
  {
    id: 'dynamics',
    step: '04',
    name: 'Dynamics & Limiter',
    short: 'True-Peak',
    precision: '-1.0 dBTP',
    summary:
      'A gentle soft-knee compressor and true-peak brickwall limiter guard against inter-sample clipping even with heavy EQ boosts.',
    details: [
      'Protects headphones and DACs from digital overs',
      'Optional late-night dynamic range leveling',
      'Real-time BS.1770 loudness & peak metering over WebSocket',
    ],
  },
  {
    id: 'output',
    step: '05',
    name: 'WASAPI Output',
    short: 'Bit-Perfect',
    precision: 'Exclusive / Shared',
    summary:
      'Direct Windows WASAPI output routing that reports the actual hardware capability granted by Windows—never fake lossless badges.',
    details: [
      'WASAPI Exclusive (DeviceInitFlags.Hog) for bit-exact DAC delivery',
      'Automatic fallback to WASAPI Shared when other apps hold the device',
      'Sample rate and bit depth reported honestly from the driver',
    ],
  },
];

const activeStageId = ref<string>('eq');
const activeStage = computed<DspStage>(
  () => dspStages.find((s) => s.id === activeStageId.value) ?? dspStages[0]!,
);

const outputMode = ref<'exclusive' | 'shared'>('exclusive');

/* --------------------------------------------------------------------------
 * 2. Interactive AutoMix & Transition Preview
 * -------------------------------------------------------------------------- */
type TransitionMode = 'automix' | 'crossfade' | 'gapless';

const transitionMode = ref<TransitionMode>('automix');

const transitionMeta: Record<
  TransitionMode,
  {
    title: string;
    badge: string;
    overlap: string;
    description: string;
    curveA: string;
    curveB: string;
    gateX: number;
  }
> = {
  automix: {
    title: 'AutoMix (BPM + Intro-Gate)',
    badge: 'SQLite SHA-256 Cache',
    overlap: '6.4s beat-aligned',
    description:
      'Mint.ManagedBassAnalysis pre-scans the next track’s BPM and silent intro gate in the background so Track B enters right on the downbeat with zero stall.',
    curveA: 'M 0 24 L 180 24 C 240 24 275 88 340 94 L 460 94',
    curveB: 'M 0 94 L 165 94 C 225 94 260 24 325 24 L 460 24',
    gateX: 248,
  },
  crossfade: {
    title: 'Equal-Power Crossfade',
    badge: 'Dual BASS Channel',
    overlap: '4.0s linear/cos',
    description:
      'CrossfadeAudioEngine opens the incoming track on the same shared BASS device and blends both float streams with equal-power cosine curves.',
    curveA: 'M 0 24 L 150 24 C 220 24 260 94 310 94 L 460 94',
    curveB: 'M 0 94 L 150 94 C 200 94 240 24 310 24 L 460 24',
    gateX: 230,
  },
  gapless: {
    title: 'Sample-Accurate Gapless',
    badge: '0 ms Silence',
    overlap: 'Continuous album flow',
    description:
      'Pre-buffers the next track’s PCM frames before end-of-stream so live concerts and concept albums transition without a single dropped sample.',
    curveA: 'M 0 24 L 228 24 L 230 94 L 460 94',
    curveB: 'M 0 94 L 230 94 L 232 24 L 460 24',
    gateX: 230,
  },
};

const activeTransition = computed(() => transitionMeta[transitionMode.value]);

/* --------------------------------------------------------------------------
 * 3. Unified Library & Profile Studio Bento
 * -------------------------------------------------------------------------- */
const providersList = [
  { name: 'Local FLAC / WAV', icon: PhVinylRecord },
  { name: 'Spotify', icon: PhSpotifyLogo },
  { name: 'Apple Music', icon: PhAppleLogo },
  { name: 'YouTube Music', icon: PhYoutubeLogo },
  { name: 'SoundCloud', icon: PhSoundcloudLogo },
];

const libraryRoutes = [
  '/library/songs',
  '/library/albums',
  '/library/artists',
  '/library/playlists',
  '/library/favorites',
  '/library/recently-added',
];

const profileWidgets = ['TopArtists', 'RecentSpins', 'ListeningStats', 'PinnedPlaylists'];

/* --------------------------------------------------------------------------
 * 4. Interactive Miniplayers & Surfaces
 * -------------------------------------------------------------------------- */
type MiniplayerSkinId = 'square' | 'lcd' | 'floating-island';

interface MiniplayerSkin {
  id: MiniplayerSkinId;
  name: string;
  size: string;
  trackId: string;
  summary: string;
  highlights: string[];
}

const miniplayerSkins: MiniplayerSkin[] = [
  {
    id: 'square',
    name: 'Square',
    size: '352 × 352 px',
    trackId: 'mbdtf',
    summary:
      'Edge-to-edge album artwork pinned above your workspace, revealing translucent playback controls only when you hover.',
    highlights: ['Frameless 1:1 album canvas', 'Always-on-top toggle', 'Hover-reveal glass transport'],
  },
  {
    id: 'lcd',
    name: 'Compact / LCD',
    size: '352 × 152 px',
    trackId: 'starboy',
    summary:
      'Tactile horizontal deck inspired by classic studio hardware—artwork, live scrubber, and crisp transport in a compact footprint.',
    highlights: ['Low-profile horizontal bar', 'Live progress & time remaining', 'Smoked or frosted glass material'],
  },
  {
    id: 'floating-island',
    name: 'Floating Island',
    size: '620 × 96 px',
    trackId: 'currents',
    summary:
      '100% transparent Electron window so only the dynamic capsule floats over your desktop with zero rectangular frame.',
    highlights: ['True transparent desktop window', 'Dot, Compact, and Expanded states', 'Instant queue & search popovers'],
  },
];

const activeSkinId = ref<MiniplayerSkinId>('floating-island');
const activeSkin = computed<MiniplayerSkin>(
  () => miniplayerSkins.find((s) => s.id === activeSkinId.value) ?? miniplayerSkins[0]!,
);
const activeSkinTrack = computed(
  () => MINT_TRACKS.find((t) => t.id === activeSkin.value.trackId) ?? MINT_TRACKS[0]!,
);
const miniPlaying = ref(true);

function selectSkin(skin: MiniplayerSkin): void {
  activeSkinId.value = skin.id;
  setActiveTrack(skin.trackId);
}

const shellLayouts = ['Calico', 'Nova', 'Mojave', 'Mavericks'];
const immersiveModes = ['Solarium', 'Sonoma', 'One', 'One Classic', 'Spectrum Deck', 'Minimal'];

/* --------------------------------------------------------------------------
 * 5. Lyrics Resolution Cascade
 * -------------------------------------------------------------------------- */
const lyricsTiers = [
  {
    tier: '01',
    source: 'Local ID3v2 SYLT / USLT',
    granularity: 'Embedded',
    detail: 'Reads synced tags straight from your local FLAC/MP3 files first—zero network needed.',
  },
  {
    tier: '02',
    source: 'Apple Music TTML',
    granularity: 'Word / Syllable',
    detail: 'Native word-by-word and background vocal timing with studio-grade cadence.',
  },
  {
    tier: '03',
    source: 'YRC / QRC',
    granularity: 'Character',
    detail: 'High-precision syllable karaoke streams parsed directly in Mint.Core.',
  },
  {
    tier: '04',
    source: 'AMLL Community',
    granularity: 'Syllable',
    detail: 'Community-timed syllable metadata with instrumental break annotations.',
  },
  {
    tier: '05',
    source: 'LRCLIB + Phonetic Engine',
    granularity: 'Line → Interpolated',
    detail: 'Line-synced LRC enhanced with phonetic syllable weights and cached in %AppData%\\Mint\\lyrics.',
  },
];

/* --------------------------------------------------------------------------
 * 6. Architecture & Technical Specifications
 * -------------------------------------------------------------------------- */
const architectureLayers = [
  {
    layer: 'Layer 01 · Shell',
    title: 'Electron 45 + CastLabs Widevine',
    detail:
      'Sandboxed window management, system tray, transparent miniplayers, DRM CDM support, and strict contextBridge IPC.',
  },
  {
    layer: 'Layer 02 · Interface',
    title: 'Vue 3 + Pinia + WebGL2',
    detail:
      '60fps album-derived ambient shader, karaoke lyrics renderer, and reactive state pushed over loopback WebSocket.',
  },
  {
    layer: 'Layer 03 · Sidecar',
    title: '.NET 10 + ManagedBass',
    detail:
      'Headless Kestrel host running 32-bit float DSP, WASAPI output, SQLite BPM cache, DPAPI secrets, and Discord RPC.',
  },
];

const specs = [
  { label: 'Audio Sidecar', value: '.NET 10 headless Kestrel + WebSocket v2 (mint-auth.<secret>)' },
  { label: 'DSP Signal Chain', value: 'ManagedBass 32-bit float · Gain (-14 LUFS) → Biquad EQ → Compressor → Limiter → BS.1770 Meter' },
  { label: 'Output Routing', value: 'WASAPI Shared / Exclusive (DeviceInitFlags.Hog — honest hardware reporting)' },
  { label: 'AutoMix Engine', value: 'CrossfadeAudioEngine + offline SQLite SHA-256 cache for BPM & intro-gate' },
  { label: 'Lyrics Pipeline', value: 'ID3v2 SYLT → Apple Music → YRC/QRC → AMLL → LRCLIB (%AppData%\\Mint\\lyrics)' },
  { label: 'Security (MINT-01 / 02)', value: 'Constant-time X-Mint-Bridge-Token loopback auth · Windows DPAPI token sealing (zero localStorage secrets)' },
  { label: 'Integrations', value: 'Local TagLibSharp · Spotify PKCE · Apple MusicKit · YouTube Music InnerTube · SoundCloud · Discord RPC' },
];
</script>

<template>
  <div class="mx-auto max-w-[1040px] px-5 pb-16 pt-16 sm:px-6 sm:pb-24 sm:pt-22">
    <!-- Hero -->
    <header class="max-w-[740px]">
      <p class="font-mono text-[11.5px] font-medium tracking-[0.14em] text-accent-text uppercase">
        Features &amp; Architecture
      </p>
      <h1
        class="hero-text-shadow mt-3 text-4xl font-bold leading-[1.06] tracking-[-0.035em] text-fg sm:text-[56px]"
      >
        Every detail, tuned for listening.
      </h1>
      <p class="mt-4 max-w-[620px] text-base leading-relaxed text-muted sm:text-[17px]">
        Mint separates audio decoding, 32-bit float DSP, and platform DRM inside a native .NET 10
        sidecar so playback stays bit-accurate, gapless, and effortless across every source.
      </p>

      <!-- Quick section jump pills -->
      <nav aria-label="Feature sections" class="mt-7 flex flex-wrap gap-2">
        <a
          v-for="item in sectionAnchors"
          :key="item.id"
          :href="`#${item.id}`"
          class="clear-glass-pill inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-fg/90 transition-colors hover:text-fg"
        >
          <component :is="item.icon" :size="14" class="text-muted" />
          <span>{{ item.label }}</span>
        </a>
      </nav>
    </header>

    <!-- 1. Interactive 32-bit Float DSP Signal Chain -->
    <section id="audio-engine" class="mt-16 scroll-mt-24 sm:mt-20">
      <div class="mb-7 max-w-[640px]">
        <p class="font-mono text-xs text-accent-text">01 · ManagedBass Audio Engine</p>
        <h2 class="hero-text-shadow mt-2 text-2xl font-semibold tracking-[-0.03em] text-fg sm:text-3xl">
          32-bit float DSP without browser audio compromises.
        </h2>
        <p class="mt-2.5 text-sm leading-relaxed text-muted sm:text-base">
          Select any stage in Mint’s real mix-thread pipeline to inspect how audio flows from disk
          or stream to your DAC.
        </p>
      </div>

      <div class="clear-glass rounded-[28px] p-5 sm:p-8">
        <!-- Interactive signal chain nodes -->
        <div class="grid gap-2.5 sm:grid-cols-5">
          <button
            v-for="stage in dspStages"
            :key="stage.id"
            type="button"
            class="group relative flex flex-col items-start rounded-2xl p-3.5 text-left transition-all"
            :class="
              activeStageId === stage.id
                ? 'bg-white text-[#111114] shadow-[0_10px_28px_rgba(0,0,0,0.3)]'
                : 'clear-glass-inner text-fg hover:bg-white/[0.11]'
            "
            @click="activeStageId = stage.id"
          >
            <div class="flex w-full items-center justify-between gap-2">
              <span
                class="font-mono text-[10px] font-semibold"
                :class="activeStageId === stage.id ? 'text-black/55' : 'text-subtle'"
              >
                {{ stage.step }}
              </span>
              <span
                class="rounded-full px-2 py-0.5 font-mono text-[10px]"
                :class="
                  activeStageId === stage.id
                    ? 'bg-black/[0.08] text-black/80'
                    : 'bg-white/[0.08] text-muted'
                "
              >
                {{ stage.short }}
              </span>
            </div>
            <span class="mt-3 text-xs font-semibold tracking-[-0.01em] sm:text-[13px]">
              {{ stage.name }}
            </span>
          </button>
        </div>

        <!-- Stage Inspector + WASAPI Mode Switcher -->
        <div class="mt-6 grid gap-5 lg:grid-cols-12">
          <div class="clear-glass-inner rounded-2xl p-5 lg:col-span-7">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <PhFaders :size="16" class="text-accent-text" />
                <h3 class="text-base font-semibold text-fg">{{ activeStage.name }}</h3>
              </div>
              <span class="rounded-full bg-white/[0.08] px-2.5 py-0.5 font-mono text-[11px] text-fg/85">
                {{ activeStage.precision }}
              </span>
            </div>

            <p class="mt-3 text-sm leading-relaxed text-muted">
              {{ activeStage.summary }}
            </p>

            <ul class="mt-4 space-y-2">
              <li
                v-for="point in activeStage.details"
                :key="point"
                class="flex items-start gap-2 text-xs leading-relaxed text-fg/90"
              >
                <PhCheck :size="14" class="mt-0.5 shrink-0 text-accent-text" />
                <span>{{ point }}</span>
              </li>
            </ul>
          </div>

          <div class="clear-glass-inner flex flex-col justify-between rounded-2xl p-5 lg:col-span-5">
            <div>
              <div class="flex items-center justify-between gap-2">
                <span class="font-mono text-[11px] text-subtle">Windows Output Mode</span>
                <PhGauge :size="15" class="text-muted" />
              </div>

              <div class="mt-3 grid grid-cols-2 gap-1.5 rounded-full bg-black/25 p-1">
                <button
                  type="button"
                  class="rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
                  :class="
                    outputMode === 'exclusive'
                      ? 'bg-white text-[#111114]'
                      : 'text-muted hover:text-fg'
                  "
                  @click="outputMode = 'exclusive'"
                >
                  WASAPI Exclusive
                </button>
                <button
                  type="button"
                  class="rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
                  :class="
                    outputMode === 'shared'
                      ? 'bg-white text-[#111114]'
                      : 'text-muted hover:text-fg'
                  "
                  @click="outputMode = 'shared'"
                >
                  WASAPI Shared
                </button>
              </div>

              <p class="mt-3.5 text-xs leading-relaxed text-muted">
                <template v-if="outputMode === 'exclusive'">
                  Bypasses the Windows software mixer via <code class="font-mono text-fg">DeviceInitFlags.Hog</code>
                  to send unaltered PCM straight to your external DAC at the track’s native sample rate.
                </template>
                <template v-else>
                  Plays cleanly alongside calls, games, and system audio while preserving Mint’s
                  full 32-bit float EQ, R128 loudness, and true-peak limiter chain.
                </template>
              </p>
            </div>

            <div class="clear-divider mt-4 flex items-center justify-between border-t pt-3 font-mono text-[11px]">
              <span class="text-subtle">Reported Capability</span>
              <span class="text-fg">
                {{ outputMode === 'exclusive' ? '24-bit · 192 kHz · Bit-Exact' : '32-bit Float · 48 kHz · Shared' }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 2. AutoMix & Gapless Crossfade -->
    <section id="automix" class="mt-20 scroll-mt-24 sm:mt-24">
      <div class="grid gap-6 lg:grid-cols-12 lg:items-center">
        <div class="lg:col-span-5">
          <p class="font-mono text-xs text-accent-text">02 · Transitions &amp; Analysis</p>
          <h2 class="hero-text-shadow mt-2 text-2xl font-semibold tracking-[-0.03em] text-fg sm:text-3xl">
            AutoMix that knows where the song actually starts.
          </h2>
          <p class="mt-3 text-sm leading-relaxed text-muted">
            While your current track plays, <code class="font-mono text-xs text-fg">Mint.ManagedBassAnalysis</code>
            pre-computes BPM and intro-gate silence into a local SHA-256 SQLite cache—so transitions
            land seamlessly without CPU spikes.
          </p>

          <div class="mt-5 flex flex-wrap gap-2">
            <button
              v-for="mode in (['automix', 'crossfade', 'gapless'] as const)"
              :key="mode"
              type="button"
              class="rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all"
              :class="
                transitionMode === mode
                  ? 'bg-white text-[#111114]'
                  : 'clear-glass-pill text-muted hover:text-fg'
              "
              @click="transitionMode = mode"
            >
              {{ mode === 'automix' ? 'AutoMix' : mode === 'crossfade' ? 'Crossfade 4s' : 'Gapless' }}
            </button>
          </div>
        </div>

        <div class="clear-glass rounded-[28px] p-5 sm:p-7 lg:col-span-7">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p class="text-sm font-semibold text-fg">{{ activeTransition.title }}</p>
              <p class="mt-0.5 font-mono text-[11px] text-subtle">{{ activeTransition.overlap }}</p>
            </div>
            <span class="clear-glass-inner rounded-full px-3 py-1 font-mono text-[11px] text-fg/85">
              {{ activeTransition.badge }}
            </span>
          </div>

          <!-- Clean SVG envelope visualization -->
          <div class="clear-glass-inner mt-5 rounded-2xl p-4">
            <div class="mb-2 flex items-center justify-between font-mono text-[10.5px] text-subtle">
              <span>Track A · Outro (84 BPM)</span>
              <span>Track B · Intro Gate (89 BPM)</span>
            </div>
            <svg
              viewBox="0 0 460 112"
              class="h-24 w-full overflow-visible"
              role="img"
              :aria-label="`${activeTransition.title} transition envelope`"
            >
              <!-- Subtle grid lines -->
              <line x1="0" y1="24" x2="460" y2="24" stroke="rgba(255,255,255,0.08)" stroke-dasharray="3 4" />
              <line x1="0" y1="94" x2="460" y2="94" stroke="rgba(255,255,255,0.08)" />

              <!-- Intro gate marker -->
              <line
                :x1="activeTransition.gateX"
                y1="10"
                :x2="activeTransition.gateX"
                y2="104"
                stroke="rgba(255,255,255,0.28)"
                stroke-dasharray="2 3"
              />

              <!-- Track A fade-out -->
              <path
                :d="activeTransition.curveA"
                fill="none"
                stroke="rgba(255,255,255,0.52)"
                stroke-width="2.25"
                stroke-linecap="round"
                class="transition-all duration-300"
              />

              <!-- Track B fade-in -->
              <path
                :d="activeTransition.curveB"
                fill="none"
                stroke="#ffffff"
                stroke-width="2.5"
                stroke-linecap="round"
                class="transition-all duration-300"
              />

              <!-- Beat-lock node -->
              <circle
                :cx="activeTransition.gateX"
                cy="59"
                r="4.5"
                fill="#ffffff"
                class="transition-all duration-300"
              />
            </svg>
          </div>

          <p class="mt-4 text-xs leading-relaxed text-muted">
            {{ activeTransition.description }}
          </p>
        </div>
      </div>
    </section>

    <!-- 3. Unified Library, Universal Catalog & Profile Studio -->
    <section id="unified-library" class="mt-20 scroll-mt-24 sm:mt-24">
      <div class="mb-7 max-w-[640px]">
        <p class="font-mono text-xs text-accent-text">03 · Library &amp; Social</p>
        <h2 class="hero-text-shadow mt-2 text-2xl font-semibold tracking-[-0.03em] text-fg sm:text-3xl">
          Five sources, one coherent music library.
        </h2>
        <p class="mt-2.5 text-sm leading-relaxed text-muted sm:text-base">
          Stop juggling tabs and separate desktop apps. Mint unifies your queue, playlists, artists,
          and listening profile without sacrificing native playback.
        </p>
      </div>

      <div class="grid gap-5 md:grid-cols-12">
        <!-- Card 1: One Queue, Five Sources -->
        <article class="clear-glass flex flex-col justify-between rounded-[24px] p-6 md:col-span-7">
          <div>
            <div class="flex items-center gap-2 text-xs font-semibold text-fg/80">
              <PhQueue :size="16" class="text-accent-text" />
              <span>Universal Queue &amp; Playlists</span>
            </div>
            <h3 class="mt-2.5 text-lg font-semibold tracking-[-0.02em] text-fg">
              Mix local FLACs and streaming tracks in the same playlist.
            </h3>
            <p class="mt-2 text-sm leading-relaxed text-muted">
              Queue a local 24-bit album right after a Spotify playlist and a SoundCloud bootleg.
              Each track plays directly through its official native provider—never proxied through
              YouTube Music.
            </p>
          </div>

          <div class="mt-5 flex flex-wrap gap-2">
            <span
              v-for="provider in providersList"
              :key="provider.name"
              class="clear-glass-inner inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-fg/90"
            >
              <component :is="provider.icon" :size="14" weight="fill" />
              <span>{{ provider.name }}</span>
            </span>
          </div>
        </article>

        <!-- Card 2: Universal Artist Catalog -->
        <article class="clear-glass flex flex-col justify-between rounded-[24px] p-6 md:col-span-5">
          <div>
            <div class="flex items-center gap-2 text-xs font-semibold text-fg/80">
              <PhSparkle :size="16" class="text-accent-text" />
              <span>Universal Artist Catalog</span>
            </div>
            <h3 class="mt-2.5 text-lg font-semibold tracking-[-0.02em] text-fg">
              ISRC-linked discographies across providers.
            </h3>
            <p class="mt-2 text-sm leading-relaxed text-muted">
              Open any artist page to browse unified albums, top tracks, and Home Mix
              recommendations resolved by ISRC—so duplicates disappear and rare local tracks sit
              right beside streaming releases.
            </p>
          </div>

          <div class="clear-glass-inner mt-5 flex items-center justify-between rounded-xl px-3.5 py-2.5 font-mono text-[11px]">
            <span class="text-subtle">Matching Key</span>
            <span class="text-fg">ISRC · Cross-Provider RPC</span>
          </div>
        </article>

        <!-- Card 3: Dedicated Library Routes -->
        <article class="clear-glass flex flex-col justify-between rounded-[24px] p-6 md:col-span-5">
          <div>
            <div class="flex items-center gap-2 text-xs font-semibold text-fg/80">
              <PhSlidersHorizontal :size="16" class="text-accent-text" />
              <span>Focused Navigation</span>
            </div>
            <h3 class="mt-2.5 text-lg font-semibold tracking-[-0.02em] text-fg">
              Dedicated library views—not cramped tabs.
            </h3>
            <p class="mt-2 text-sm leading-relaxed text-muted">
              Songs, Albums, Artists, Playlists, Favorites, and Recently Added each have their own
              fast view. Recently Added strictly tracks items you explicitly saved with
              <code class="font-mono text-xs text-fg">+</code>, never play-history noise.
            </p>
          </div>

          <div class="mt-5 flex flex-wrap gap-1.5">
            <code
              v-for="route in libraryRoutes"
              :key="route"
              class="clear-glass-inner rounded-lg px-2.5 py-1 font-mono text-[11px] text-fg/85"
            >
              {{ route }}
            </code>
          </div>
        </article>

        <!-- Card 4: Profile Studio & Discord RPC -->
        <article class="clear-glass flex flex-col justify-between rounded-[24px] p-6 md:col-span-7">
          <div>
            <div class="flex items-center gap-2 text-xs font-semibold text-fg/80">
              <PhUserCircle :size="16" class="text-accent-text" />
              <span>Profile Studio &amp; Discord RPC</span>
            </div>
            <h3 class="mt-2.5 text-lg font-semibold tracking-[-0.02em] text-fg">
              Your listening identity, synced and live on Discord.
            </h3>
            <p class="mt-2 text-sm leading-relaxed text-muted">
              Customize your profile banner, avatar, bio, and modular listening widgets—backed by
              Supabase outbox sync. Built-in native Discord Rich Presence connects directly over
              Windows named pipes with zero external plugins.
            </p>
          </div>

          <div class="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap gap-1.5">
              <span
                v-for="widget in profileWidgets"
                :key="widget"
                class="clear-glass-inner rounded-full px-2.5 py-1 font-mono text-[11px] text-fg/85"
              >
                {{ widget }}
              </span>
            </div>

            <span class="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted">
              <PhDiscordLogo :size="14" weight="fill" class="text-fg" />
              <span>Native Pipe RPC</span>
            </span>
          </div>
        </article>
      </div>
    </section>

    <!-- 4. Interactive Miniplayers & Desktop Surfaces -->
    <section id="desktop-surfaces" class="mt-20 scroll-mt-24 sm:mt-24">
      <div class="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div class="max-w-[580px]">
          <p class="font-mono text-xs text-accent-text">04 · Desktop Surfaces &amp; Miniplayers</p>
          <h2 class="hero-text-shadow mt-2 text-2xl font-semibold tracking-[-0.03em] text-fg sm:text-3xl">
            Three curated miniplayers, zero window clutter.
          </h2>
          <p class="mt-2.5 text-sm leading-relaxed text-muted">
            Switch skins below to preview each curated miniplayer and watch the live ambient shader
            adapt to the active cover art.
          </p>
        </div>

        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="skin in miniplayerSkins"
            :key="skin.id"
            type="button"
            class="rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all"
            :class="
              activeSkinId === skin.id
                ? 'bg-white text-[#111114]'
                : 'clear-glass-pill text-muted hover:text-fg'
            "
            @click="selectSkin(skin)"
          >
            {{ skin.name }}
          </button>
        </div>
      </div>

      <div class="grid gap-6 lg:grid-cols-12">
        <!-- Live Miniplayer Stage -->
        <div
          class="clear-glass-stage relative flex min-h-[300px] items-center justify-center overflow-hidden rounded-[26px] p-6 sm:p-10 lg:col-span-7"
        >
          <!-- Square Miniplayer Preview -->
          <div
            v-if="activeSkinId === 'square'"
            class="group relative h-[228px] w-[228px] overflow-hidden rounded-[24px] shadow-[0_24px_56px_rgba(0,0,0,0.55)]"
          >
            <img
              :src="activeSkinTrack.artworkUrl"
              :alt="activeSkinTrack.album"
              class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
            <div
              class="absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-black/80 via-black/20 to-transparent p-4"
            >
              <div class="flex items-center justify-between">
                <span class="rounded-full bg-black/45 px-2.5 py-0.5 font-mono text-[10px] text-white/85 backdrop-blur-md">
                  352 × 352
                </span>
              </div>
              <div>
                <p class="truncate text-sm font-semibold text-white">{{ activeSkinTrack.title }}</p>
                <p class="truncate text-xs text-white/75">{{ activeSkinTrack.artist }}</p>
                <div class="mt-3 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    aria-label="Previous track"
                    class="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
                  >
                    <PhSkipBack :size="14" weight="fill" />
                  </button>
                  <button
                    type="button"
                    :aria-label="miniPlaying ? 'Pause' : 'Play'"
                    class="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#111114] transition-transform hover:scale-105"
                    @click="miniPlaying = !miniPlaying"
                  >
                    <PhPause v-if="miniPlaying" :size="16" weight="fill" />
                    <PhPlay v-else :size="16" weight="fill" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next track"
                    class="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
                  >
                    <PhSkipForward :size="14" weight="fill" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Compact / LCD Miniplayer Preview -->
          <div
            v-else-if="activeSkinId === 'lcd'"
            class="clear-glass w-full max-w-[360px] rounded-[22px] p-4 shadow-[0_24px_56px_rgba(0,0,0,0.45)]"
          >
            <div class="flex items-center gap-3.5">
              <img
                :src="activeSkinTrack.artworkUrl"
                :alt="activeSkinTrack.album"
                class="h-14 w-14 shrink-0 rounded-xl object-cover"
              />
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-semibold text-fg">{{ activeSkinTrack.title }}</p>
                <p class="truncate text-xs text-muted">{{ activeSkinTrack.artist }}</p>
                <div class="mt-2 flex items-center gap-2 font-mono text-[10px] text-subtle">
                  <span>1:08</span>
                  <div class="h-1 flex-1 overflow-hidden rounded-full bg-white/15">
                    <div class="h-full w-[42%] rounded-full bg-white" />
                  </div>
                  <span>-2:42</span>
                </div>
              </div>
            </div>
            <div class="mt-3.5 flex items-center justify-between border-t border-white/[0.08] pt-3">
              <span class="font-mono text-[10px] text-subtle">352 × 152 · LCD</span>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous track"
                  class="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted hover:text-fg"
                >
                  <PhSkipBack :size="14" weight="fill" />
                </button>
                <button
                  type="button"
                  :aria-label="miniPlaying ? 'Pause' : 'Play'"
                  class="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#111114]"
                  @click="miniPlaying = !miniPlaying"
                >
                  <PhPause v-if="miniPlaying" :size="14" weight="fill" />
                  <PhPlay v-else :size="14" weight="fill" />
                </button>
                <button
                  type="button"
                  aria-label="Next track"
                  class="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted hover:text-fg"
                >
                  <PhSkipForward :size="14" weight="fill" />
                </button>
              </div>
            </div>
          </div>

          <!-- Floating Island Miniplayer Preview -->
          <div
            v-else
            class="flex w-full max-w-[490px] items-center gap-3.5 rounded-full bg-[#111114]/88 px-3.5 py-2.5 shadow-[0_24px_60px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-2xl"
          >
            <img
              :src="activeSkinTrack.artworkUrl"
              :alt="activeSkinTrack.album"
              class="h-11 w-11 shrink-0 rounded-full object-cover"
            />
            <div class="min-w-0 flex-1">
              <p class="truncate text-xs font-semibold text-white">{{ activeSkinTrack.title }}</p>
              <p class="truncate text-[11px] text-white/65">{{ activeSkinTrack.artist }}</p>
              <div class="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/15">
                <div class="h-full w-[58%] rounded-full bg-white" />
              </div>
            </div>
            <div class="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous track"
                class="inline-flex h-7 w-7 items-center justify-center rounded-full text-white/75 hover:text-white"
              >
                <PhSkipBack :size="13" weight="fill" />
              </button>
              <button
                type="button"
                :aria-label="miniPlaying ? 'Pause' : 'Play'"
                class="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#111114]"
                @click="miniPlaying = !miniPlaying"
              >
                <PhPause v-if="miniPlaying" :size="14" weight="fill" />
                <PhPlay v-else :size="14" weight="fill" />
              </button>
              <button
                type="button"
                aria-label="Next track"
                class="inline-flex h-7 w-7 items-center justify-center rounded-full text-white/75 hover:text-white"
              >
                <PhSkipForward :size="13" weight="fill" />
              </button>
              <PhSpeakerHigh :size="14" class="ml-1 hidden text-white/60 sm:block" />
            </div>
          </div>
        </div>

        <!-- Active Skin Details -->
        <div class="clear-glass flex flex-col justify-between rounded-[26px] p-6 lg:col-span-5">
          <div>
            <span class="font-mono text-[11px] text-subtle">{{ activeSkin.size }}</span>
            <h3 class="mt-1.5 text-xl font-semibold tracking-[-0.02em] text-fg">
              {{ activeSkin.name }} Miniplayer
            </h3>
            <p class="mt-2.5 text-sm leading-relaxed text-muted">
              {{ activeSkin.summary }}
            </p>

            <ul class="mt-5 space-y-2.5">
              <li
                v-for="point in activeSkin.highlights"
                :key="point"
                class="flex items-center gap-2 text-xs text-fg/90"
              >
                <PhCheck :size="14" class="shrink-0 text-accent-text" />
                <span>{{ point }}</span>
              </li>
            </ul>
          </div>

          <div class="clear-divider mt-6 border-t pt-4">
            <p class="font-mono text-[11px] text-subtle">Also included in Mint</p>
            <div class="mt-2.5 space-y-2 text-xs">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="font-semibold text-fg/80">Shells:</span>
                <span
                  v-for="layout in shellLayouts"
                  :key="layout"
                  class="clear-glass-inner rounded-full px-2.5 py-0.5 text-[11px] text-muted"
                >
                  {{ layout }}
                </span>
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="font-semibold text-fg/80">Immersive:</span>
                <span
                  v-for="mode in immersiveModes"
                  :key="mode"
                  class="clear-glass-inner rounded-full px-2.5 py-0.5 text-[11px] text-muted"
                >
                  {{ mode }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 5. 5-Tier Lyrics Resolution Cascade -->
    <section id="lyrics-engine" class="mt-20 scroll-mt-24 sm:mt-24">
      <div class="clear-glass rounded-[28px] p-6 sm:p-8">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div class="max-w-[580px]">
            <p class="font-mono text-xs text-accent-text">05 · Lyrics Resolution Cascade</p>
            <h2 class="mt-2 text-2xl font-semibold tracking-[-0.03em] text-fg sm:text-3xl">
              Five fallback tiers, cached locally for instant playback.
            </h2>
            <p class="mt-2 text-sm leading-relaxed text-muted">
              Mint resolves the highest-precision timing available, interpolates syllables using
              phonetic weights when needed, and detects instrumental breaks automatically.
            </p>
          </div>
          <RouterLink
            to="/"
            class="clear-glass-pill inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-fg"
          >
            <span>Try live lyrics on Overview</span>
            <PhArrowRight :size="13" />
          </RouterLink>
        </div>

        <ol class="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <li
            v-for="item in lyricsTiers"
            :key="item.tier"
            class="clear-glass-inner flex flex-col justify-between rounded-2xl p-4"
          >
            <div>
              <div class="flex items-center justify-between gap-2">
                <span class="font-mono text-[11px] font-semibold text-accent-text">{{ item.tier }}</span>
                <span class="rounded-full bg-white/[0.07] px-2 py-0.5 font-mono text-[10px] text-muted">
                  {{ item.granularity }}
                </span>
              </div>
              <h3 class="mt-3 text-sm font-semibold text-fg">{{ item.source }}</h3>
              <p class="mt-1.5 text-xs leading-relaxed text-muted">{{ item.detail }}</p>
            </div>
          </li>
        </ol>
      </div>
    </section>

    <!-- 6. 3-Layer Architecture, Security & Technical Specifications -->
    <section id="specs" class="mt-20 scroll-mt-24 sm:mt-24">
      <div class="mb-7 max-w-[640px]">
        <p class="font-mono text-xs text-accent-text">06 · Architecture &amp; Security</p>
        <h2 class="hero-text-shadow mt-2 text-2xl font-semibold tracking-[-0.03em] text-fg sm:text-3xl">
          Isolated by design. Transparent under the hood.
        </h2>
      </div>

      <!-- 3-Layer Stack -->
      <div class="grid gap-4 md:grid-cols-3">
        <div
          v-for="item in architectureLayers"
          :key="item.layer"
          class="clear-glass rounded-[22px] p-5"
        >
          <p class="font-mono text-[11px] text-subtle">{{ item.layer }}</p>
          <h3 class="mt-1.5 text-base font-semibold text-fg">{{ item.title }}</h3>
          <p class="mt-2 text-xs leading-relaxed text-muted">{{ item.detail }}</p>
        </div>
      </div>

      <!-- Security Callout Strip -->
      <div class="mt-5 grid gap-4 sm:grid-cols-2">
        <div class="clear-glass flex items-start gap-3.5 rounded-[22px] p-5">
          <div class="clear-glass-inner flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-fg">
            <PhShieldCheck :size="18" />
          </div>
          <div>
            <p class="text-sm font-semibold text-fg">MINT-01 · Constant-Time Loopback Auth</p>
            <p class="mt-1 text-xs leading-relaxed text-muted">
              Every private HTTP and WebSocket endpoint requires a per-session secret
              (<code class="font-mono text-fg">X-Mint-Bridge-Token</code> / <code class="font-mono text-fg">mint-auth.&lt;secret&gt;</code>)
              validated in constant time, blocking unauthorized local web origins.
            </p>
          </div>
        </div>

        <div class="clear-glass flex items-start gap-3.5 rounded-[22px] p-5">
          <div class="clear-glass-inner flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-fg">
            <PhLockKey :size="18" />
          </div>
          <div>
            <p class="text-sm font-semibold text-fg">MINT-02 · Windows DPAPI Credential Sealing</p>
            <p class="mt-1 text-xs leading-relaxed text-muted">
              Account refresh tokens are encrypted at rest via Windows DPAPI inside the .NET
              sidecar and never persisted inside Electron renderer <code class="font-mono text-fg">localStorage</code>.
            </p>
          </div>
        </div>
      </div>

      <!-- Technical Specifications Table + CTA -->
      <div class="clear-glass mt-6 rounded-[28px] p-6 sm:p-8">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p class="font-mono text-xs text-muted">Technical Specifications</p>
            <h3 class="mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-fg">
              Under the hood.
            </h3>
          </div>
          <span class="clear-glass-inner inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] text-fg/85">
            <PhLightning :size="13" weight="fill" class="text-accent-text" />
            <span>{{ SITE_CONFIG.platformLabel }}</span>
          </span>
        </div>

        <dl class="mt-6 divide-y divide-white/[0.06]">
          <div
            v-for="row in specs"
            :key="row.label"
            class="grid gap-1.5 py-4 sm:grid-cols-12 sm:gap-6"
          >
            <dt class="text-xs font-semibold text-muted sm:col-span-4">{{ row.label }}</dt>
            <dd class="font-mono text-xs leading-relaxed text-fg sm:col-span-8">{{ row.value }}</dd>
          </div>
        </dl>

        <div class="mt-8 flex flex-wrap items-center gap-3">
          <RouterLink
            to="/download"
            class="inline-flex h-11 items-center gap-2 rounded-full bg-btn-primary-bg px-6 text-sm font-semibold text-btn-primary-fg transition-colors hover:bg-btn-primary-hover"
          >
            <PhDownloadSimple :size="16" weight="bold" />
            <span>Download Mint {{ SITE_CONFIG.version }}</span>
          </RouterLink>

          <RouterLink
            to="/support"
            class="clear-glass-pill inline-flex h-11 items-center rounded-full px-5 text-sm font-semibold text-fg"
          >
            Support &amp; FAQ
          </RouterLink>
        </div>
      </div>
    </section>
  </div>
</template>
