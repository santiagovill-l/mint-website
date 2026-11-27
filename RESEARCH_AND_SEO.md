# Mint Website — Reference Research, SEO Audit Plan & Vercel Optimization

## 1. Comparative Analysis of Reference Websites

### 1.1. Supaste (`https://www.supaste.com/`)
- **What works well:**
  - **Floating pill navigation** that anchors the page without visual heaviness.
  - **Interactive product demonstrations** embedded directly in the landing flow (no heavy auto-playing MP4s or generic stock art).
  - **Calm, uncluttered editorial rhythm**: short eyebrow label, focused value proposition, immediate product stage, structured feature sections, privacy FAQ, and a clean app-icon closing CTA.
- **What Mint adopts:**
  - Floating pill navbar and clear editorial cadence.
  - Real, interactive DOM previews of the actual Mint interface (shell layouts, Floating Island, Lyrics + Settings, Audio Labs) instead of invented illustrations.
- **What Mint intentionally avoids:**
  - External Google Fonts (`Inter` / `Instrument Serif`) and decorative Framer gradients. Mint uses its own self-hosted typefaces (`HostGrotesk.woff2` and `InterVariable.woff2`) and its real light/dark surfaces (`#ffffff` / `#f6f5f8` / `#f0f0f3` / `#19191f`).

### 1.2. Liner (`https://tryliner.fun/`)
- **What works well:**
  - **Crystal-clear positioning**: *"word-synced lyrics and no ads"* communicates the listener's core desire in one glance.
  - **Lyrics as a first-class showcase**: treats real-time, word/syllable-synced lyrics as the centerpiece rather than burying them in a bullet point.
  - **Privacy transparency**: states zero mandatory telemetry and local caching upfront.
- **How Mint differentiates itself cleanly:**
  - Liner relies on YouTube Music as its underlying playback source.
  - **Mint plays every platform natively**:
    - **Local files** (`FLAC`, `ALAC`, `WAV`, `MP3`, `DSD`) → `.NET 10 + ManagedBass` 32-bit float + WASAPI bit-perfect.
    - **Spotify** → Official **Web Playback SDK** & Spotify Soloist with **Widevine CDM** (CastLabs Electron 45) + OAuth 2.0 PKCE. **Never re-routed or converted to YouTube Music.**
    - **Apple Music** → Official **MusicKit JS** + MediaUserToken + **FairPlay** streaming + synced catalog lyrics. **Never proxied through YouTube Music.**
    - **YouTube Music** → Native C# InnerTube protocol adaptive streaming (exclusively for YouTube Music tracks).
    - **SoundCloud** → OAuth 2.0 direct catalog & streaming.

### 1.3. Riff (`https://riff.hs.vc/`)
- **What works well:**
  - **Direct, confident product messaging**: *"no backend, no telemetry, no paid tiers, no ads"*.
  - **Visual & audio customization**: highlights layouts, EQ, and karaoke mode directly.
- **How Mint differentiates itself cleanly:**
  - Mint combines multi-source native DRM playback with an audiophile `.NET 10 + ManagedBass` DSP pipeline (`BS.1770 −14 LUFS`, Biquad EQ, Compressor, True-Peak Limiter, SQLite SHA-256 AutoMix), Windows DPAPI token sealing (`MINT-02`), and 4 shell layouts + 6 immersive modes + 3 transparent miniplayers.

---

## 2. Technical SEO & Vercel Optimization Plan

### 2.1. Fixing the SPA Crawlability Gap
Standard Vite + Vue 3 SPAs ship an empty `<div id="app"></div>`, causing search engines and AI crawlers to index blank metadata or delay rendering.
- **Solution implemented (`scripts/postbuild-seo.mjs`):**
  1. Generates static HTML entry points for every public route (`/`, `/features`, `/download`, `/changelog`, `/support`, `/privacy`) plus `dist/404.html` (`<meta name="robots" content="noindex, nofollow" />`).
  2. Injects route-specific `<title>`, `<meta name="description">`, `<link rel="canonical">`, Open Graph (`og:*`), Twitter Cards (`summary_large_image`), Schema.org JSON-LD (`SoftwareApplication`, `WebSite`, `FAQPage`), and semantic `<noscript>` fallback content into every static HTML file.
  3. Generates `dist/sitemap.xml` and `dist/robots.txt` (explicitly allowing `/assets/` and `/fonts/` so Googlebot renders layout accurately).

### 2.2. Core Web Vitals (CWV) Strategy
- **LCP (Largest Contentful Paint < 1.8s):**
  - Zero third-party font requests: `HostGrotesk.woff2` (31 KB) is self-hosted in `public/fonts/` and preloaded in `<head>`.
  - Code-splitting via Vite `manualChunks` (`vendor-vue`, `vendor-router`, `vendor-icons`) and lazy-loaded route views.
- **INP (Interaction to Next Paint < 100ms):**
  - Lightweight interactive demos; karaoke sweep animates the registered `@property --karaoke` CSS custom property via `requestAnimationFrame` on active/next lines only (matching Mint's `LyricsPanel.vue` architecture).
- **CLS (Cumulative Layout Shift < 0.05):**
  - Explicit aspect ratios and dimensions on SVG layout previews (`viewBox` 320×200), showcase containers, and brand marks.

### 2.3. Vercel Edge Configuration (`vercel.json`)
- `cleanUrls: true` and `trailingSlash: false` to prevent duplicate URL indexing.
- `Cache-Control: public, max-age=31536000, immutable` on `/assets/*` and `/fonts/*`.
- Security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy`).
- SPA fallback rewrite (`/(.*) -> /index.html`) that still serves prerendered static route directories first on Vercel Edge.

---

## 3. Recommended SEO Test Battery

1. **Automated Build-Time SEO Gate (`pnpm verify:seo`):**
   - Validates presence of all prerendered route HTML files, `sitemap.xml`, `robots.txt`, `404.html`, `og-mint.png`, and self-hosted `HostGrotesk.woff2`.
   - Enforces `<title>` (15–65 chars), `<meta name="description">` (70–165 chars), single canonical URL without trailing slash, valid JSON-LD parsing, and absence of external Google Fonts links.
2. **Google Lighthouse (Mobile & Desktop):**
   - Run via Chrome DevTools or CLI (`npx lighthouse https://<domain> --preset=desktop` and mobile) targeting **95+ across Performance, Accessibility, Best Practices, and SEO**.
3. **Google PageSpeed Insights:**
   - Verify Field/Lab LCP, INP, and CLS metrics on the live Vercel deployment.
4. **Google Rich Results Test & Schema Markup Validator:**
   - Test `/` (`SoftwareApplication` + `WebSite`) and `/support` (`FAQPage`) to confirm zero structured-data warnings.
5. **Social Preview Debuggers:**
   - Verify `og-mint.png` (1200×630) and card metadata with OpenGraph.xyz / LinkedIn Post Inspector / Discord embed.
6. **Google Search Console:**
   - Submit `https://<domain>/sitemap.xml`, run **URL Inspection → Test Live URL** on `/` and `/download`, and confirm Googlebot sees full prerendered HTML.
7. **Vercel Speed Insights:**
   - Monitor real-user Core Web Vitals (RUM) across Windows desktop visitors after launch.
