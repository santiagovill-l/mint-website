import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const SITE_URL = 'https://getmint.studio';
const release = JSON.parse(fs.readFileSync(path.join(rootDir, 'src/data/release.json'), 'utf8'));
const changelog = JSON.parse(fs.readFileSync(path.join(rootDir, 'src/data/changelog.json'), 'utf8'));
const VERSION = release.version;
const RELEASE_DATE = release.date;
const CHANGELOG_VERSIONS = changelog.map((entry) => `v${entry.version}`);
const CHANGELOG_VERSION_LIST = `${CHANGELOG_VERSIONS.slice(0, -1).join(', ')} and ${CHANGELOG_VERSIONS.at(-1)}`;

const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: 'Mint',
  url: `${SITE_URL}/`,
  logo: {
    '@type': 'ImageObject',
    url: `${SITE_URL}/apple-touch-icon.png`,
    width: 180,
    height: 180,
  },
  sameAs: [
    'https://github.com/santiagovill-l/mint-releases',
    'https://www.instagram.com/getmint.studio',
    'https://www.tiktok.com/@getmint.studio',
    'https://discord.gg/FauVMksD',
  ],
};

const softwareApplicationSchema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  '@id': `${SITE_URL}/#software`,
  name: 'Mint',
  operatingSystem: 'Windows 10, Windows 11, macOS 12+, Linux',
  applicationCategory: 'MultimediaApplication',
  applicationSubCategory: 'Music Player',
  softwareVersion: VERSION,
  dateModified: RELEASE_DATE,
  fileSize: release.downloads.windows.size,
  isAccessibleForFree: true,
  description:
    'Native desktop music player uniting Local bit-perfect audio (ManagedBass 32-bit float), Spotify (Web Playback SDK + Widevine), Apple Music (MusicKit JS + FairPlay), TIDAL (API v2 + PKCE), YouTube Music (InnerTube), and SoundCloud in one universal queue with real-time word-synced karaoke lyrics.',
  url: `${SITE_URL}/`,
  downloadUrl: `${SITE_URL}/download`,
  releaseNotes: `${SITE_URL}/changelog`,
  image: `${SITE_URL}/og-mint.png`,
  screenshot: [
    `${SITE_URL}/og-mint.png`,
    `${SITE_URL}/mockups/mint-nova-dark.webp`,
    `${SITE_URL}/mockups/mint-solarium.webp`,
    `${SITE_URL}/mockups/mint-audio-eq-dark.webp`,
  ],
  featureList: [
    'Native playback for Local FLAC/ALAC/WAV/DSD, Spotify, Apple Music, TIDAL, YouTube Music, and SoundCloud in one universal queue',
    'ManagedBass 32-bit float DSP with WASAPI Exclusive output, BS.1770 -14 LUFS loudness normalization, Biquad EQ, and True-Peak limiter',
    'Real-time word and syllable-synced karaoke lyrics with Solarium immersive mode',
    '4 desktop layouts (Nova, Calico, Mojave, Mavericks) and 3 transparent floating miniplayers',
    'Listen Together synchronized listening rooms via Discord',
    'Local-first architecture with Windows DPAPI token sealing and zero ads',
  ],
  publisher: {
    '@id': `${SITE_URL}/#organization`,
  },
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
};

const websiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  name: 'Mint',
  url: `${SITE_URL}/`,
  description:
    'Official website for Mint, the native high-fidelity desktop music player for Windows, macOS, and Linux.',
  publisher: {
    '@id': `${SITE_URL}/#organization`,
  },
};

function breadcrumbSchema(name, routePath) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: `${SITE_URL}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name,
        item: `${SITE_URL}${routePath}`,
      },
    ],
  };
}

const supportFaqs = [
  {
    question: 'Does Mint convert Spotify or Apple Music tracks into YouTube Music streams?',
    answer:
      'No. Every platform plays natively through its own official pipeline: Local files via .NET 10 + ManagedBass 32-bit float, Spotify via the official Web Playback SDK and Spotify Soloist with Widevine CDM, Apple Music via MusicKit JS and FairPlay, TIDAL via official API v2 (OAuth 2.0 + PKCE) and its web player inside Mint’s isolated DRM host, YouTube Music via native C# InnerTube, and SoundCloud via OAuth 2.0 direct streaming.',
  },
  {
    question: 'Do I need paid subscriptions for Spotify, Apple Music, or TIDAL?',
    answer:
      'Local library playback is completely free and works offline. Streaming integrations connect directly to your existing accounts — Spotify Web Playback requires Spotify Premium, Apple Music requires an active Apple Music subscription, and full-length TIDAL playback requires an active TIDAL subscription.',
  },
  {
    question: 'How does bit-perfect WASAPI playback work in Mint?',
    answer:
      'Mint runs a native .NET 10 + ManagedBass audio sidecar outside the interface’s web view. When Exclusive WASAPI is enabled on a compatible DAC, Mint reports the exact capability granted by Windows rather than faking bit-perfect badges.',
  },
  {
    question: 'Where do synchronized karaoke lyrics come from?',
    answer:
      'Mint checks embedded local ID3v2 SYLT tags first, then resolves LyricsPlus, Better Lyrics, LrcMux, Karalyr, LiriQo, Lyrica, Apple Music, YRC/QRC, AMLL, and LRCLIB. Resolved lyrics are cached locally under %AppData%\\Mint\\lyrics so repeat listens load instantly.',
  },
  {
    question: 'Where is Mint available? Are mobile versions coming?',
    answer: `Mint is available on desktop for Windows 10 & 11 (x64), macOS 12+ (Apple Silicon), and Linux x86_64 (AppImage and .deb). Windows is the tuned, fully supported build; macOS and Linux ship as previews where local files, YouTube Music, and SoundCloud work natively (while Spotify’s in-app player, full Apple Music playback, and TIDAL await Widevine support). Mobile apps for iOS and Android are already in development.`,
  },
  {
    question: 'How do updates work?',
    answer:
      'Mint checks for a new version a few seconds after it opens and from Settings → Account → Updates. Updates are downloaded from GitHub, signed, and verified by Mint before installing. On Windows the installer closes Mint, updates it and opens it again; your library, playlists and accounts are kept.',
  },
  {
    question: 'How are my account tokens stored?',
    answer:
      'Desktop session refresh tokens are sealed with Windows DPAPI inside the local backend and are never persisted in browser localStorage. All local IPC traffic between the UI and sidecar requires a per-session authentication token.',
  },
];

const noscriptNav =
  '<nav aria-label="Primary"><a href="/">Overview</a> | <a href="/features">Features</a> | <a href="/download">Download</a> | <a href="/changelog">Changelog</a> | <a href="/support">Support &amp; FAQ</a> | <a href="/privacy">Privacy</a></nav>';

const routes = [
  {
    path: '/',
    title: 'Mint — Native Desktop Music Player',
    description:
      'Native desktop music player for Windows, macOS & Linux—Local FLAC, Spotify, Apple Music, TIDAL, YouTube Music, SoundCloud & karaoke lyrics.',
    ogImage: '/og-mint.png',
    ogImageAlt:
      'Mint — Every platform, played natively. High-fidelity desktop music player with 32-bit DSP, TIDAL, and karaoke lyrics.',
    changefreq: 'weekly',
    priority: '1.0',
    lastmod: RELEASE_DATE,
    noscript: `<main>${noscriptNav}<h1>Mint — Every platform, played natively.</h1><p>Native desktop music player for Windows 10/11, macOS, and Linux powered by .NET 10 and ManagedBass 32-bit float audio, uniting Local FLAC/ALAC, Spotify, Apple Music, TIDAL, YouTube Music, and SoundCloud in one universal queue with real-time word-synced karaoke lyrics and zero ads.</p></main>`,
    schemas: [softwareApplicationSchema, websiteSchema, organizationSchema],
  },
  {
    path: '/features',
    title: 'Features, Native Playback & ManagedBass Audio — Mint',
    description:
      'Native platform playback (no YouTube proxy), ManagedBass 32-bit float DSP, real-time syllable-synced karaoke lyrics, Dynamic Floating Island, and 4 layouts.',
    ogImage: '/og-features.png',
    ogImageAlt:
      'Mint Features — 32-bit float ManagedBass DSP, WASAPI exclusive output, and syllable-synced Solarium karaoke lyrics.',
    changefreq: 'monthly',
    priority: '0.9',
    lastmod: RELEASE_DATE,
    noscript: `<main>${noscriptNav}<h1>Features &amp; Audio — Mint</h1><p>Native playback per platform, BS.1770 -14 LUFS loudness normalization, Biquad EQ, True-Peak limiting, AutoMix SQLite BPM cache, real-time character/syllable/line lyrics, Dynamic Floating Island, and 4 desktop layouts.</p></main>`,
    schemas: [
      { ...softwareApplicationSchema, url: `${SITE_URL}/features` },
      breadcrumbSchema('Features', '/features'),
    ],
  },
  {
    path: '/download',
    title: 'Download Mint for Windows, macOS & Linux',
    description:
      'Download Mint for Windows, macOS, and Linux with the bundled .NET 10 ManagedBass audio engine and signed automatic updates. Verify SHA-256 checksums.',
    ogImage: '/og-download.png',
    ogImageAlt:
      'Download Mint for Windows 10 & 11, macOS Apple Silicon, and Linux — free forever with zero ads.',
    changefreq: 'weekly',
    priority: '0.9',
    lastmod: RELEASE_DATE,
    noscript: `<main>${noscriptNav}<h1>Download Mint</h1><p>Download Mint for Windows 10/11 (x64, v${release.downloads.windows.version}, ${release.downloads.windows.size}), macOS Apple Silicon (v${release.downloads.macos.version}, ${release.downloads.macos.size}), and Linux x86_64 AppImage (v${release.downloads['linux-appimage'].version}, ${release.downloads['linux-appimage'].size}) or .deb (${release.downloads['linux-deb'].size}). Free forever with zero ads and signed automatic updates.</p></main>`,
    schemas: [
      { ...softwareApplicationSchema, url: `${SITE_URL}/download` },
      breadcrumbSchema('Download', '/download'),
    ],
  },
  {
    path: '/changelog',
    title: 'Changelog & Release Notes — Mint',
    description:
      'Release history for Mint covering Tauri shell, Listen Together, Mint Nova layout, Dynamic Floating Island, ManagedBass DSP, and DPAPI security hardening.',
    ogImage: '/og-changelog.png',
    ogImageAlt:
      'Mint Changelog & Release Notes — latest updates across Tauri shell, ManagedBass DSP, and lyrics.',
    changefreq: 'weekly',
    priority: '0.7',
    lastmod: RELEASE_DATE,
    noscript: `<main>${noscriptNav}<h1>Changelog — Mint</h1><p>Release notes for Mint ${CHANGELOG_VERSION_LIST}, including the Tauri desktop shell, Listen Together, smart playlists, signed automatic updates, Mint Nova, Dynamic Floating Island, and ManagedBass DSP.</p></main>`,
    schemas: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Mint Changelog & Release Notes',
        url: `${SITE_URL}/changelog`,
        dateModified: RELEASE_DATE,
        isPartOf: { '@id': `${SITE_URL}/#website` },
      },
      breadcrumbSchema('Changelog', '/changelog'),
    ],
  },
  {
    path: '/support',
    title: 'Support & FAQ — Mint',
    description:
      'Answers about native Spotify, Apple Music, and TIDAL playback, bit-perfect WASAPI output, real-time karaoke lyrics sources, macOS/Linux previews, and DPAPI privacy.',
    ogImage: '/og-support.png',
    ogImageAlt:
      'Mint Support & FAQ — native playback, bit-perfect WASAPI output, and 5-tier synchronized lyrics.',
    changefreq: 'monthly',
    priority: '0.7',
    lastmod: RELEASE_DATE,
    noscript: `<main>${noscriptNav}<h1>Support &amp; FAQ — Mint</h1><p>Frequently asked questions about native platform playback, WASAPI bit-perfect audio, synchronized karaoke lyrics, macOS and Linux previews, signed updates, and Windows DPAPI security.</p></main>`,
    schemas: [
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: supportFaqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
      },
      breadcrumbSchema('Support & FAQ', '/support'),
    ],
  },
  {
    path: '/privacy',
    title: 'Privacy & Local-First Security — Mint',
    description:
      'How Mint protects your library and credentials: local-first storage, Windows DPAPI token sealing (MINT-02), and constant-time loopback IPC authentication (MINT-01).',
    ogImage: '/og-privacy.png',
    ogImageAlt:
      'Mint Privacy & Security — local-first desktop architecture with Windows DPAPI and constant-time loopback IPC.',
    changefreq: 'monthly',
    priority: '0.5',
    lastmod: RELEASE_DATE,
    noscript: `<main>${noscriptNav}<h1>Privacy &amp; Security — Mint</h1><p>Local-first desktop architecture with Windows DPAPI credential sealing (MINT-02) and constant-time loopback IPC authentication (MINT-01).</p></main>`,
    schemas: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Mint Privacy & Local-First Security',
        url: `${SITE_URL}/privacy`,
        isPartOf: { '@id': `${SITE_URL}/#website` },
      },
      breadcrumbSchema('Privacy', '/privacy'),
    ],
  },
];

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildHtml(templateHtml, route, { noindex = false } = {}) {
  const canonical = `${SITE_URL}${route.path === '/' ? '/' : route.path}`;
  const titleEscaped = escapeHtml(route.title);
  const descEscaped = escapeHtml(route.description);
  const ogImageUrl = `${SITE_URL}${route.ogImage || '/og-mint.png'}`;
  const ogImageAltEscaped = escapeHtml(route.ogImageAlt || route.title);
  const jsonLd = route.schemas
    .map((schema) => `<script type="application/ld+json">${JSON.stringify(schema)}</script>`)
    .join('\n    ');

  let html = templateHtml;
  html = html.replace(/<title>.*?<\/title>/s, `<title>${titleEscaped}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${descEscaped}" />`,
  );
  html = html.replace(
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="robots" content="${noindex ? 'noindex, nofollow' : 'index, follow'}" />`,
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${canonical}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${titleEscaped}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${descEscaped}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${canonical}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${ogImageUrl}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image:alt" content="${ogImageAltEscaped}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${titleEscaped}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${descEscaped}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image" content="${ogImageUrl}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:image:alt"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image:alt" content="${ogImageAltEscaped}" />`,
  );

  html = html.replace('</head>', `    ${jsonLd}\n  </head>`);
  html = html.replace(
    '<div id="app"></div>',
    `<div id="app"></div>\n    <noscript>${route.noscript}</noscript>`,
  );

  return html;
}

const baseHtmlPath = path.join(distDir, 'index.html');
const baseHtml = fs.readFileSync(baseHtmlPath, 'utf8');

for (const route of routes) {
  const html = buildHtml(baseHtml, route);
  if (route.path === '/') {
    fs.writeFileSync(baseHtmlPath, html, 'utf8');
  } else {
    const dir = path.join(distDir, route.path.slice(1));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
  }
}

const notFoundHtml = buildHtml(
  baseHtml,
  {
    ...routes[0],
    title: 'Page Not Found — Mint',
    description: 'The requested page could not be found on Mint.',
    noscript: `<main>${noscriptNav}<h1>Page Not Found</h1><p>Return to the <a href="/">Mint homepage</a>.</p></main>`,
    schemas: [websiteSchema],
  },
  { noindex: true },
);
fs.writeFileSync(path.join(distDir, '404.html'), notFoundHtml, 'utf8');

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map(
    (r) => `  <url>
    <loc>${SITE_URL}${r.path === '/' ? '/' : r.path}</loc>
    <lastmod>${r.lastmod}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemap, 'utf8');

const robots = `User-agent: *
Allow: /
Disallow: /listen/
Disallow: /open
Disallow: /ingest/

Sitemap: ${SITE_URL}/sitemap.xml
`;
fs.writeFileSync(path.join(distDir, 'robots.txt'), robots, 'utf8');

const llmsTxt = `# Mint

> Native high-fidelity desktop music player for Windows, macOS, and Linux. Unites Local bit-perfect audio (ManagedBass 32-bit float), Spotify, Apple Music, TIDAL, YouTube Music, and SoundCloud in one universal queue with real-time word-synced karaoke lyrics and zero ads.

- Latest version: v${VERSION} (${RELEASE_DATE})
- Price: Free, no ads, no paid tiers
- Platforms: Windows 10 & 11 (x64, full support), macOS 12+ Apple Silicon (preview), Linux x86_64 AppImage & .deb (preview)

## Key Pages
- [Overview](${SITE_URL}/): Product showcase, native platform playback, layouts, and karaoke lyrics.
- [Features](${SITE_URL}/features): ManagedBass 32-bit float DSP, WASAPI Exclusive bit-perfect audio, BS.1770 -14 LUFS loudness normalization, AutoMix, and 4 desktop layouts.
- [Download](${SITE_URL}/download): Official installers and SHA-256 checksums for Windows, macOS, and Linux.
- [Changelog](${SITE_URL}/changelog): Full release history (${CHANGELOG_VERSION_LIST}).
- [Support & FAQ](${SITE_URL}/support): Answers about native playback, streaming accounts, lyrics sources, updates, and privacy.
- [Privacy & Security](${SITE_URL}/privacy): Local-first storage, Windows DPAPI token sealing (MINT-02), and loopback IPC authentication (MINT-01).

## Core Differentiators
- Every streaming service plays natively through its own official SDK or protocol (never proxied or converted to YouTube Music).
- Local FLAC, ALAC, WAV, MP3, and DSD playback through a dedicated .NET 10 + ManagedBass 32-bit float audio engine.
- Real-time word and syllable-synced karaoke lyrics with multi-source resolution and local caching.
`;
fs.writeFileSync(path.join(distDir, 'llms.txt'), llmsTxt, 'utf8');

console.log(`SEO postbuild complete: ${routes.length} routes, 404.html, sitemap.xml, robots.txt, llms.txt`);
