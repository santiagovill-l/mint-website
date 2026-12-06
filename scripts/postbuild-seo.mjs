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
const CHANGELOG_VERSIONS = changelog.map((entry) => `v${entry.version}`);
const CHANGELOG_VERSION_LIST = `${CHANGELOG_VERSIONS.slice(0, -1).join(', ')} and ${CHANGELOG_VERSIONS.at(-1)}`;

const routes = [
  {
    path: '/',
    title: 'Mint — Native Desktop Music Player for Windows',
    description:
      'Native Windows music player for local bit-perfect audio, Spotify, Apple Music, YouTube Music, and SoundCloud—with real-time karaoke lyrics and zero ads.',
    ogImage: '/og-mint.png',
    ogImageAlt: 'Mint — Every platform, played natively. High-fidelity desktop music player with 32-bit DSP and karaoke lyrics.',
    changefreq: 'weekly',
    priority: '1.0',
    noscript:
      '<h1>Mint — Every platform, played natively.</h1><p>Native Windows 10/11 desktop music player powered by .NET 10 and ManagedBass 32-bit float audio, uniting Local FLAC/ALAC, Spotify, Apple Music, YouTube Music, and SoundCloud in one queue with real-time karaoke lyrics.</p>',
    schemas: [
      {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'Mint',
        operatingSystem: 'Windows 10, Windows 11',
        applicationCategory: 'MultimediaApplication',
        softwareVersion: VERSION,
        description:
          'Native Windows desktop music player with Local ManagedBass 32-bit audio, Spotify Web Playback SDK + Widevine, Apple Music MusicKit + FairPlay, YouTube Music InnerTube, and SoundCloud.',
        url: `${SITE_URL}/`,
        downloadUrl: `${SITE_URL}/download`,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Mint',
        url: `${SITE_URL}/`,
      },
    ],
  },
  {
    path: '/features',
    title: 'Features, Native Playback & ManagedBass Audio — Mint',
    description:
      'Native platform playback (no YouTube proxy), ManagedBass 32-bit float DSP, real-time syllable-synced karaoke lyrics, Dynamic Floating Island, and 4 layouts.',
    ogImage: '/og-features.png',
    ogImageAlt: 'Mint Features — 32-bit float ManagedBass DSP, WASAPI exclusive output, and syllable-synced Solarium karaoke lyrics.',
    changefreq: 'monthly',
    priority: '0.9',
    noscript:
      '<h1>Features &amp; Audio — Mint</h1><p>Native playback per platform, BS.1770 -14 LUFS loudness normalization, Biquad EQ, True-Peak limiting, AutoMix SQLite BPM cache, real-time character/syllable/line lyrics, and 4 desktop layouts.</p>',
    schemas: [
      {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'Mint',
        operatingSystem: 'Windows 10, Windows 11',
        applicationCategory: 'MultimediaApplication',
        softwareVersion: VERSION,
        url: `${SITE_URL}/features`,
      },
    ],
  },
  {
    path: '/download',
    title: 'Download Mint for Windows 10 & 11 (64-bit)',
    description:
      'Download Mint for Windows with the bundled .NET 10 ManagedBass audio engine and CastLabs Widevine CDM. Verify the SHA-256 checksum and system requirements.',
    ogImage: '/og-download.png',
    ogImageAlt: 'Download Mint for Windows 10 & 11, macOS Apple Silicon, and Linux — free forever with zero ads.',
    changefreq: 'weekly',
    priority: '0.9',
    noscript:
      '<h1>Download Mint for Windows</h1><p>Self-contained Windows 10 &amp; 11 (64-bit) installer including the native .NET 10 ManagedBass audio engine and CastLabs Widevine CDM.</p>',
    schemas: [
      {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'Mint',
        operatingSystem: 'Windows 10, Windows 11',
        applicationCategory: 'MultimediaApplication',
        softwareVersion: VERSION,
        downloadUrl: `${SITE_URL}/download`,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
    ],
  },
  {
    path: '/changelog',
    title: 'Changelog & Release Notes — Mint',
    description:
      'Release history for Mint covering Mint Nova layout, Dynamic Floating Island, transparent miniplayers, ManagedBass DSP, and Windows DPAPI security hardening.',
    ogImage: '/og-changelog.png',
    ogImageAlt: 'Mint Changelog & Release Notes — latest updates across Tauri shell, ManagedBass DSP, and lyrics.',
    changefreq: 'weekly',
    priority: '0.7',
    noscript:
      `<h1>Changelog — Mint</h1><p>Release notes for Mint ${CHANGELOG_VERSION_LIST}.</p>`,
    schemas: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Mint Changelog',
        url: `${SITE_URL}/changelog`,
      },
    ],
  },
  {
    path: '/support',
    title: 'Support & FAQ — Mint',
    description:
      'Answers about native Spotify and Apple Music playback, bit-perfect WASAPI output, real-time karaoke lyrics sources, and Windows DPAPI privacy in Mint.',
    ogImage: '/og-support.png',
    ogImageAlt: 'Mint Support & FAQ — native playback, bit-perfect WASAPI output, and 5-tier synchronized lyrics.',
    changefreq: 'monthly',
    priority: '0.7',
    noscript:
      '<h1>Support &amp; FAQ — Mint</h1><p>Frequently asked questions about native platform playback, WASAPI audio, synchronized lyrics, and Windows DPAPI security.</p>',
    schemas: [
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Does Mint convert Spotify or Apple Music tracks into YouTube Music streams?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'No. Every platform plays natively through its own official SDK or protocol: ManagedBass for Local, Web Playback SDK + Widevine for Spotify, MusicKit JS + FairPlay for Apple Music, native C# InnerTube for YouTube Music, and OAuth 2.0 for SoundCloud.',
            },
          },
          {
            '@type': 'Question',
            name: 'Where do synchronized karaoke lyrics come from?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Mint checks embedded local ID3v2 SYLT tags first, then resolves LyricsPlus, Better Lyrics, LrcMux, Karalyr, LiriQo, Lyrica, Apple Music, YRC/QRC, AMLL, and LRCLIB.',
            },
          },
        ],
      },
    ],
  },
  {
    path: '/privacy',
    title: 'Privacy & Local-First Security — Mint',
    description:
      'How Mint protects your library and credentials: local-first storage, Windows DPAPI token sealing (MINT-02), and constant-time loopback IPC authentication (MINT-01).',
    ogImage: '/og-privacy.png',
    ogImageAlt: 'Mint Privacy & Security — local-first desktop architecture with Windows DPAPI and constant-time loopback IPC.',
    changefreq: 'monthly',
    priority: '0.5',
    noscript:
      '<h1>Privacy — Mint</h1><p>Local-first desktop architecture with Windows DPAPI credential sealing and constant-time loopback IPC authentication.</p>',
    schemas: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Mint Privacy',
        url: `${SITE_URL}/privacy`,
      },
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
    noscript: '<h1>Page Not Found</h1><p>Return to the Mint homepage.</p>',
  },
  { noindex: true },
);
fs.writeFileSync(path.join(distDir, '404.html'), notFoundHtml, 'utf8');

const today = new Date().toISOString().slice(0, 10);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map(
    (r) => `  <url>
    <loc>${SITE_URL}${r.path === '/' ? '/' : r.path}</loc>
    <lastmod>${today}</lastmod>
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

Sitemap: ${SITE_URL}/sitemap.xml
`;
fs.writeFileSync(path.join(distDir, 'robots.txt'), robots, 'utf8');

console.log(`SEO postbuild complete: ${routes.length} routes, 404.html, sitemap.xml, robots.txt`);
