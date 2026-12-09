# Mint Website — Reference Research, SEO Audit Plan & Vercel Optimization

## 1. Technical SEO & Vercel Optimization Plan

### 1.1. Fixing the SPA Crawlability Gap
Standard Vite + Vue 3 SPAs ship an empty `<div id="app"></div>`, causing search engines and AI crawlers to index blank metadata or delay rendering.
- **Solution implemented (`scripts/postbuild-seo.mjs`):**
  1. Generates static HTML entry points for every public route (`/`, `/features`, `/download`, `/changelog`, `/support`, `/privacy`) plus `dist/404.html` (`<meta name="robots" content="noindex, nofollow" />`).
  2. Injects route-specific `<title>`, `<meta name="description">`, `<link rel="canonical">`, Open Graph (`og:*`), Twitter Cards (`summary_large_image`), Schema.org JSON-LD (`SoftwareApplication`, `WebSite`, `FAQPage`), and semantic `<noscript>` fallback content into every static HTML file.
  3. Generates `dist/sitemap.xml` and `dist/robots.txt` (explicitly allowing `/assets/` and `/fonts/` so Googlebot renders layout accurately).

### 1.2. Core Web Vitals (CWV) Strategy
- **LCP (Largest Contentful Paint < 1.8s):**
  - Zero third-party font requests: `HostGrotesk.woff2` (31 KB) is self-hosted in `public/fonts/` and preloaded in `<head>`.
  - Code-splitting via Vite `manualChunks` (`vendor-vue`, `vendor-router`, `vendor-icons`) and lazy-loaded route views.
- **INP (Interaction to Next Paint < 100ms):**
  - Lightweight interactive demos; karaoke sweep animates the registered `@property --karaoke` CSS custom property via `requestAnimationFrame` on active/next lines only (matching Mint's `LyricsPanel.vue` architecture).
- **CLS (Cumulative Layout Shift < 0.05):**
  - Explicit aspect ratios and dimensions on SVG layout previews (`viewBox` 320×200), showcase containers, and brand marks.

### 1.3. Vercel Edge Configuration (`vercel.json`)
- `cleanUrls: true` and `trailingSlash: false` to prevent duplicate URL indexing.
- `Cache-Control: public, max-age=31536000, immutable` on `/assets/*` and `/fonts/*`.
- Security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy`).
- SPA fallback rewrite (`/(.*) -> /index.html`) that still serves prerendered static route directories first on Vercel Edge.

---

## 2. Recommended SEO Test Battery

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
