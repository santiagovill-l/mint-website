import { RELEASES } from './changelog';
import { SITE_CONFIG } from './site';

const CHANGELOG_VERSIONS = RELEASES.map((release) => release.version);
const CHANGELOG_VERSION_LIST = `${CHANGELOG_VERSIONS.slice(0, -1).join(', ')} and ${CHANGELOG_VERSIONS.at(-1)}`;

export interface RouteSeoMeta {
  path: string;
  title: string;
  description: string;
  ogImage: string;
  ogImageAlt: string;
  changefreq: 'weekly' | 'monthly';
  priority: string;
  noscriptSummary: string;
  schemas: Record<string, unknown>[];
}

const softwareApplicationSchema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Mint',
  operatingSystem: 'Windows 10, Windows 11, macOS 12+, Linux',
  applicationCategory: 'MultimediaApplication',
  softwareVersion: SITE_CONFIG.version,
  description:
    'Native desktop music player for Windows, macOS, and Linux uniting Local bit-perfect audio (ManagedBass), Spotify (Web Playback SDK + Widevine), Apple Music (MusicKit JS + FairPlay), TIDAL (API v2 + PKCE), YouTube Music (InnerTube), and SoundCloud in one universal queue with real-time word-synced lyrics.',
  url: `${SITE_CONFIG.siteUrl}/`,
  downloadUrl: `${SITE_CONFIG.siteUrl}/download`,
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
};

const websiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'Mint',
  url: `${SITE_CONFIG.siteUrl}/`,
  description:
    'Official website for Mint, the native high-fidelity desktop music player for Windows, macOS, and Linux.',
};

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'Does Mint convert Spotify or Apple Music tracks into YouTube Music streams?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'No. Every platform plays natively using its own official protocol or SDK: Local files via .NET 10 ManagedBass 32-bit float, Spotify via Web Playback SDK with Widevine CDM, Apple Music via MusicKit JS and FairPlay, TIDAL via official API v2 (OAuth 2.0 + PKCE), YouTube Music via native C# InnerTube, and SoundCloud via OAuth 2.0 direct streaming.',
      },
    },
    {
      '@type': 'Question',
      name: 'Where do synchronized karaoke lyrics come from?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Mint checks embedded local ID3v2 SYLT tags first, then resolves LyricsPlus, Better Lyrics, LrcMux, Karalyr, LiriQo, Lyrica, Apple Music, YRC/QRC, AMLL, and LRCLIB with local disk caching.',
      },
    },
    {
      '@type': 'Question',
      name: 'How are my account tokens stored?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Desktop session refresh tokens are sealed with Windows DPAPI inside the local .NET backend and are never persisted in browser localStorage.',
      },
    },
  ],
};

export const ROUTE_SEO: Record<string, RouteSeoMeta> = {
  '/': {
    path: '/',
    title: 'Mint — Native Desktop Music Player',
    description:
      'Native desktop music player for Windows, macOS & Linux—Local FLAC, Spotify, Apple Music, TIDAL, YouTube Music, SoundCloud & karaoke lyrics.',
    ogImage: '/og-mint.png',
    ogImageAlt: 'Mint — Every platform, played natively. High-fidelity desktop music player with 32-bit DSP, TIDAL, and karaoke lyrics.',
    changefreq: 'weekly',
    priority: '1.0',
    noscriptSummary:
      'Mint is a native desktop music player for Windows, macOS, and Linux powered by .NET 10 and ManagedBass 32-bit float audio, combining Local FLAC/ALAC, Spotify, Apple Music, TIDAL, YouTube Music, and SoundCloud into one queue with syllable-synced lyrics.',
    schemas: [softwareApplicationSchema, websiteSchema],
  },
  '/features': {
    path: '/features',
    title: 'Features, Native Playback & ManagedBass Audio — Mint',
    description:
      'Native platform playback (no YouTube proxy), ManagedBass 32-bit float DSP, real-time syllable-synced karaoke lyrics, Dynamic Floating Island, and 4 layouts.',
    ogImage: '/og-features.png',
    ogImageAlt: 'Mint Features — 32-bit float ManagedBass DSP, WASAPI exclusive output, and syllable-synced Solarium karaoke lyrics.',
    changefreq: 'monthly',
    priority: '0.9',
    noscriptSummary:
      'Mint features native playback per provider, BS.1770 -14 LUFS loudness normalization, Biquad EQ, True-Peak limiting, AutoMix SQLite BPM cache, real-time character/syllable/line lyrics, and 4 desktop layouts.',
    schemas: [softwareApplicationSchema],
  },
  '/download': {
    path: '/download',
    title: 'Download Mint for Windows, macOS & Linux',
    description:
      'Download Mint for Windows, macOS, and Linux with the bundled .NET 10 ManagedBass audio engine and signed automatic updates. Verify SHA-256 checksums.',
    ogImage: '/og-download.png',
    ogImageAlt: 'Download Mint for Windows 10 & 11, macOS Apple Silicon, and Linux — free forever with zero ads.',
    changefreq: 'weekly',
    priority: '0.9',
    noscriptSummary:
      `Download Mint v${SITE_CONFIG.version} for Windows 10/11 (x64), macOS on Apple Silicon and Linux x86_64. Self-contained installer with the ManagedBass audio engine and signed automatic updates.`,
    schemas: [softwareApplicationSchema],
  },
  '/changelog': {
    path: '/changelog',
    title: 'Changelog & Release Notes — Mint',
    description:
      'Release history for Mint covering Tauri shell, Listen Together, Mint Nova layout, Dynamic Floating Island, ManagedBass DSP, and DPAPI security hardening.',
    ogImage: '/og-changelog.png',
    ogImageAlt: 'Mint Changelog & Release Notes — latest updates across Tauri shell, ManagedBass DSP, and lyrics.',
    changefreq: 'weekly',
    priority: '0.7',
    noscriptSummary:
      `Mint release notes for versions ${CHANGELOG_VERSION_LIST} including the Tauri desktop shell, Listen Together, smart playlists, signed automatic updates, Mint Nova, Floating Island, Karaoke Lyrics, and MINT-01/MINT-02 security updates.`,
    schemas: [websiteSchema],
  },
  '/support': {
    path: '/support',
    title: 'Support & FAQ — Mint',
    description:
      'Answers about native Spotify, Apple Music, and TIDAL playback, bit-perfect WASAPI output, real-time karaoke lyrics sources, macOS/Linux previews, and DPAPI privacy.',
    ogImage: '/og-support.png',
    ogImageAlt: 'Mint Support & FAQ — native playback, bit-perfect WASAPI output, and 5-tier synchronized lyrics.',
    changefreq: 'monthly',
    priority: '0.7',
    noscriptSummary:
      'Frequently asked questions about Mint native platform playback, WASAPI output, lyric timing sources, and DPAPI security.',
    schemas: [faqSchema],
  },
  '/privacy': {
    path: '/privacy',
    title: 'Privacy & Local-First Security — Mint',
    description:
      'How Mint protects your library and credentials: local-first storage, Windows DPAPI token sealing (MINT-02), and constant-time loopback IPC authentication (MINT-01).',
    ogImage: '/og-privacy.png',
    ogImageAlt: 'Mint Privacy & Security — local-first desktop architecture with Windows DPAPI and constant-time loopback IPC.',
    changefreq: 'monthly',
    priority: '0.5',
    noscriptSummary:
      'Mint stores your local library index, lyrics cache, and BPM database locally on Windows and seals session tokens with DPAPI.',
    schemas: [websiteSchema],
  },
};

export function getRouteSeo(path: string): RouteSeoMeta {
  const normalized = path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
  return ROUTE_SEO[normalized] ?? ROUTE_SEO['/']!;
}
