import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const websiteRoot = path.resolve(__dirname, '..');
const publicDir = path.join(websiteRoot, 'public');
const release = JSON.parse(fs.readFileSync(path.join(websiteRoot, 'src/data/release.json'), 'utf8'));
const changelog = JSON.parse(fs.readFileSync(path.join(websiteRoot, 'src/data/changelog.json'), 'utf8'));

const VERSION = `v${release.version}`;
const LATEST_RELEASES = changelog.slice(0, 3);

async function toDataUrl(relPath, mime) {
  const buf = await readFile(path.join(publicDir, relPath));
  return `data:${mime};base64,${buf.toString('base64')}`;
}

const assets = {
  hostGrotesk: await toDataUrl('fonts/HostGrotesk.woff2', 'font/woff2'),
  interVar: await toDataUrl('fonts/InterVariable.woff2', 'font/woff2'),
  mintIcon: await toDataUrl('brand/mint-app-128.png', 'image/png'),
  calico: await toDataUrl('mockups/mint-calico-dark.webp', 'image/webp'),
  solarium: await toDataUrl('mockups/mint-solarium.webp', 'image/webp'),
  audioEq: await toDataUrl('mockups/mint-audio-eq-dark.webp', 'image/webp'),
};

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function shortSummary(text, max = 92) {
  const clean = String(text || '').trim();
  if (clean.length <= max) return clean;
  const sliced = clean.slice(0, max - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = (lastSpace > 40 ? sliced.slice(0, lastSpace) : sliced).replace(/[,;:\s]+$/, '');
  return `${base}…`;
}

/**
 * Apple Human Interface Guidelines & Apple.com Editorial Design Tokens:
 * - Pure black (#000000) primary canvas; #1c1c1e secondary grouped surface; #2c2c2e tertiary.
 * - Optical label hierarchy: #f5f5f7 primary, #86868b secondary, rgba(255,255,255,0.42) tertiary.
 * - Size-specific tracking: display -0.04em / leading 1.04; title -0.028em; body -0.012em.
 * - Translucent materials with bright 1px inset top specular edge and soft architectural depth.
 * - Zero decorative rainbow blobs or neon clutter; only measured album/product light where earned.
 */
const SHARED_CSS = `
  @font-face {
    font-family: "Host Grotesk";
    src: url("${assets.hostGrotesk}") format("woff2");
    font-weight: 1 999;
    font-style: normal;
  }
  @font-face {
    font-family: "Inter Variable";
    src: url("${assets.interVar}") format("woff2");
    font-weight: 100 900;
    font-style: normal;
  }

  :root {
    --bg: #000000;
    --surface-1: #141416;
    --surface-2: #1c1c1e;
    --surface-3: #2c2c2e;
    --label: #f5f5f7;
    --label-secondary: #86868b;
    --label-tertiary: rgba(245, 245, 247, 0.44);
    --hairline: rgba(255, 255, 255, 0.09);
    --hairline-strong: rgba(255, 255, 255, 0.16);
    --apple-red: #fa233b;
    --apple-blue: #0a84ff;
    --apple-green: #30d158;
  }

  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  html, body {
    width: 1200px;
    height: 630px;
    overflow: hidden;
    background: var(--bg);
    color: var(--label);
    font-family: "Host Grotesk", "Inter Variable", -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif;
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
    font-optical-sizing: auto;
  }

  .canvas {
    position: relative;
    width: 1200px;
    height: 630px;
    overflow: hidden;
    background: var(--bg);
  }

  /* Subtle studio overhead vignette — tactile depth without colored blobs */
  .studio-light {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: radial-gradient(ellipse 80% 55% at 50% 0%, rgba(255, 255, 255, 0.055) 0%, rgba(255, 255, 255, 0) 70%);
  }

  /* Apple squircle icon treatment */
  .app-icon {
    display: block;
    border-radius: 22.5%;
    box-shadow:
      0 18px 40px rgba(0, 0, 0, 0.72),
      0 0 0 1px rgba(255, 255, 255, 0.14);
  }

  .eyebrow {
    font-family: "Inter Variable", -apple-system, sans-serif;
    font-size: 15px;
    font-weight: 600;
    letter-spacing: -0.01em;
    color: var(--label-secondary);
  }

  .display {
    font-weight: 700;
    letter-spacing: -0.04em;
    line-height: 1.04;
    color: var(--label);
  }

  .display-muted {
    color: var(--label-secondary);
  }

  .subhead {
    font-family: "Inter Variable", -apple-system, sans-serif;
    font-size: 21px;
    font-weight: 400;
    line-height: 1.38;
    letter-spacing: -0.015em;
    color: var(--label-secondary);
  }

  /* Apple HIG Grouped Surface (Settings / What's New / macOS sheet) */
  .hig-group {
    background: rgba(28, 28, 30, 0.82);
    backdrop-filter: saturate(180%) blur(28px);
    -webkit-backdrop-filter: saturate(180%) blur(28px);
    border-radius: 22px;
    border: 1px solid var(--hairline);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.14),
      0 28px 70px rgba(0, 0, 0, 0.65);
    overflow: hidden;
  }

  .hig-row {
    padding: 20px 26px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
  }

  .hig-row + .hig-row {
    border-top: 1px solid var(--hairline);
  }

  /* Hardware/App Window Bezel (macOS / Apple Music keynote style) */
  .bezel {
    border-radius: 16px;
    overflow: hidden;
    background: #0d0d10;
    border: 1px solid rgba(255, 255, 255, 0.14);
    box-shadow:
      0 40px 100px rgba(0, 0, 0, 0.85),
      inset 0 1px 0 rgba(255, 255, 255, 0.24);
  }

  .bezel img {
    display: block;
    width: 100%;
    height: auto;
  }

  .brand-lockup {
    display: inline-flex;
    align-items: center;
    gap: 14px;
  }

  .brand-wordmark {
    font-size: 24px;
    font-weight: 600;
    letter-spacing: -0.03em;
    color: var(--label);
  }

  .brand-sep {
    color: rgba(245, 245, 247, 0.24);
    font-weight: 400;
    font-size: 20px;
  }

  .brand-section {
    font-family: "Inter Variable", -apple-system, sans-serif;
    font-size: 19px;
    font-weight: 500;
    letter-spacing: -0.015em;
    color: var(--label-secondary);
  }
`;

function wrapPage(bodyHtml, extraCss = '') {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>${SHARED_CSS}\n${extraCss}</style>
</head>
<body>
  ${bodyHtml}
</body>
</html>`;
}

const CARDS = [
  /* ------------------------------------------------------------------------
   * 1. HOME — Apple.com Product Hero (Centered Typography + Rising Window)
   * ------------------------------------------------------------------------ */
  {
    file: 'og-mint.png',
    html: wrapPage(
      `
      <div class="canvas home-canvas">
        <div class="studio-light"></div>
        <div class="window-halo"></div>

        <header class="home-header">
          <div class="brand-lockup">
            <img class="app-icon" src="${assets.mintIcon}" width="44" height="44" alt="Mint" />
            <span class="brand-wordmark">Mint</span>
          </div>
          <h1 class="display home-headline">
            Every platform, <span class="display-muted">played natively.</span>
          </h1>
          <p class="subhead home-sub">
            Local FLAC, Spotify, Apple Music, TIDAL, YouTube Music, and SoundCloud.
          </p>
        </header>

        <div class="home-stage">
          <div class="bezel home-window">
            <img src="${assets.calico}" alt="Mint Desktop" />
          </div>
        </div>
      </div>
      `,
      `
      .home-canvas {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding-top: 46px;
      }
      .window-halo {
        position: absolute;
        left: 50%;
        bottom: -140px;
        transform: translateX(-50%);
        width: 900px;
        height: 440px;
        border-radius: 999px;
        background: radial-gradient(ellipse at center, rgba(217, 27, 134, 0.22) 0%, rgba(52, 87, 255, 0.14) 45%, rgba(0, 0, 0, 0) 74%);
        filter: blur(50px);
        pointer-events: none;
      }
      .home-header {
        position: relative;
        z-index: 2;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 14px;
      }
      .home-headline {
        font-size: 56px;
        margin-top: 2px;
      }
      .home-sub {
        font-size: 20px;
        max-width: 760px;
      }
      .home-stage {
        position: relative;
        z-index: 2;
        margin-top: 32px;
        width: 820px;
      }
      .home-window {
        border-radius: 18px 18px 0 0;
        border-bottom: none;
        box-shadow:
          0 -10px 60px rgba(0, 0, 0, 0.7),
          0 0 0 1px rgba(255, 255, 255, 0.14),
          inset 0 1px 0 rgba(255, 255, 255, 0.26);
      }
      `,
    ),
  },

  /* ------------------------------------------------------------------------
   * 2. FEATURES — Apple Two-Tone Editorial Split + Clean Layered Windows
   * ------------------------------------------------------------------------ */
  {
    file: 'og-features.png',
    html: wrapPage(
      `
      <div class="canvas feat-canvas">
        <div class="studio-light"></div>
        <div class="feat-halo"></div>

        <div class="feat-left">
          <div class="brand-lockup">
            <img class="app-icon" src="${assets.mintIcon}" width="44" height="44" alt="Mint" />
            <span class="brand-wordmark">Mint</span>
            <span class="brand-sep">/</span>
            <span class="brand-section">Features</span>
          </div>

          <div class="feat-copy">
            <h1 class="display feat-headline">
              32-bit float DSP.<br /><span class="display-muted">Syllable-synced lyrics.</span>
            </h1>
            <p class="subhead feat-sub">
              ManagedBass audio engine, bit-perfect WASAPI output, AutoMix, and Solarium mode.
            </p>
          </div>

          <div class="feat-meta">
            <span>WASAPI Exclusive</span>
            <span class="dot">·</span>
            <span>BS.1770 Loudness</span>
            <span class="dot">·</span>
            <span>4 Desktop Layouts</span>
          </div>
        </div>

        <div class="feat-right">
          <div class="bezel feat-back">
            <img src="${assets.solarium}" alt="Mint Solarium" />
          </div>
          <div class="bezel feat-front">
            <img src="${assets.audioEq}" alt="Mint Equalizer" />
          </div>
        </div>
      </div>
      `,
      `
      .feat-canvas {
        display: flex;
        align-items: stretch;
        padding: 56px 64px;
      }
      .feat-halo {
        position: absolute;
        right: -60px;
        top: 50%;
        transform: translateY(-50%);
        width: 660px;
        height: 520px;
        background: radial-gradient(circle, rgba(217, 27, 134, 0.16) 0%, rgba(52, 87, 255, 0.1) 46%, rgba(0, 0, 0, 0) 72%);
        filter: blur(60px);
        pointer-events: none;
      }
      .feat-left {
        position: relative;
        z-index: 2;
        width: 500px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .feat-copy {
        display: flex;
        flex-direction: column;
        gap: 18px;
      }
      .feat-headline {
        font-size: 54px;
      }
      .feat-sub {
        font-size: 19.5px;
        max-width: 440px;
      }
      .feat-meta {
        display: flex;
        align-items: center;
        gap: 10px;
        font-family: "Inter Variable", -apple-system, sans-serif;
        font-size: 14.5px;
        font-weight: 500;
        color: var(--label-tertiary);
        letter-spacing: -0.01em;
      }
      .feat-meta .dot {
        opacity: 0.45;
      }
      .feat-right {
        position: relative;
        z-index: 2;
        flex: 1;
        margin-left: 24px;
      }
      .feat-back {
        position: absolute;
        top: 6px;
        right: -36px;
        width: 470px;
        opacity: 0.92;
      }
      .feat-front {
        position: absolute;
        bottom: 6px;
        left: 8px;
        width: 480px;
        box-shadow:
          0 44px 100px rgba(0, 0, 0, 0.92),
          0 0 0 1px rgba(255, 255, 255, 0.18),
          inset 0 1px 0 rgba(255, 255, 255, 0.28);
      }
      `,
    ),
  },

  /* ------------------------------------------------------------------------
   * 3. DOWNLOAD — Iconic Apple Centered App-Icon Keynote Card
   * ------------------------------------------------------------------------ */
  {
    file: 'og-download.png',
    html: wrapPage(
      `
      <div class="canvas dl-canvas">
        <div class="studio-light"></div>
        <div class="dl-glow"></div>

        <div class="dl-center">
          <img class="app-icon dl-icon" src="${assets.mintIcon}" width="108" height="108" alt="Mint" />

          <h1 class="display dl-headline">
            Get Mint. <span class="display-muted">Free forever.</span>
          </h1>

          <p class="subhead dl-sub">
            Self-contained desktop installer with the .NET 10 ManagedBass audio engine and signed updates.
          </p>

          <div class="hig-group dl-platforms">
            <div class="dl-plat dl-plat-primary">
              <div class="dl-plat-name">Windows</div>
              <div class="dl-plat-meta">10 &amp; 11 · x64 · ${escapeHtml(release.downloads.windows.size)}</div>
            </div>
            <div class="dl-plat">
              <div class="dl-plat-name">macOS</div>
              <div class="dl-plat-meta">Apple Silicon · Preview</div>
            </div>
            <div class="dl-plat">
              <div class="dl-plat-name">Linux</div>
              <div class="dl-plat-meta">AppImage &amp; .deb · Preview</div>
            </div>
          </div>

          <div class="dl-foot">Mint ${escapeHtml(VERSION)} · Zero ads · SHA-256 verified</div>
        </div>
      </div>
      `,
      `
      .dl-canvas {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 48px 72px;
      }
      .dl-glow {
        position: absolute;
        top: 64px;
        left: 50%;
        transform: translateX(-50%);
        width: 420px;
        height: 220px;
        background: radial-gradient(circle, rgba(255, 255, 255, 0.09) 0%, rgba(0, 0, 0, 0) 70%);
        filter: blur(36px);
        pointer-events: none;
      }
      .dl-center {
        position: relative;
        z-index: 2;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        width: 100%;
      }
      .dl-icon {
        margin-bottom: 26px;
        box-shadow:
          0 24px 60px rgba(0, 0, 0, 0.85),
          0 0 0 1px rgba(255, 255, 255, 0.16);
      }
      .dl-headline {
        font-size: 62px;
      }
      .dl-sub {
        margin-top: 16px;
        font-size: 20px;
        max-width: 720px;
      }
      .dl-platforms {
        margin-top: 38px;
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        width: 820px;
      }
      .dl-plat {
        padding: 20px 24px;
        text-align: left;
      }
      .dl-plat + .dl-plat {
        border-left: 1px solid var(--hairline);
      }
      .dl-plat-primary {
        background: rgba(255, 255, 255, 0.045);
      }
      .dl-plat-name {
        font-size: 19px;
        font-weight: 600;
        letter-spacing: -0.02em;
        color: var(--label);
      }
      .dl-plat-meta {
        margin-top: 4px;
        font-family: "Inter Variable", -apple-system, sans-serif;
        font-size: 13.5px;
        color: var(--label-secondary);
      }
      .dl-foot {
        margin-top: 26px;
        font-family: "Inter Variable", -apple-system, sans-serif;
        font-size: 14px;
        font-weight: 500;
        color: var(--label-tertiary);
        letter-spacing: -0.005em;
      }
      `,
    ),
  },

  /* ------------------------------------------------------------------------
   * 4. CHANGELOG — Apple "What's New" Grouped Sheet
   * ------------------------------------------------------------------------ */
  {
    file: 'og-changelog.png',
    html: wrapPage(
      `
      <div class="canvas cl-canvas">
        <div class="studio-light"></div>

        <div class="cl-left">
          <div class="brand-lockup">
            <img class="app-icon" src="${assets.mintIcon}" width="44" height="44" alt="Mint" />
            <span class="brand-wordmark">Mint</span>
            <span class="brand-sep">/</span>
            <span class="brand-section">Changelog</span>
          </div>

          <div class="cl-copy">
            <h1 class="display cl-headline">
              What’s new<br /><span class="display-muted">in Mint.</span>
            </h1>
            <p class="subhead cl-sub">
              Release notes across playback, TIDAL, ManagedBass DSP, and lyrics.
            </p>
          </div>

          <div class="eyebrow">Latest release · ${escapeHtml(VERSION)}</div>
        </div>

        <div class="cl-right">
          <div class="hig-group cl-sheet">
            ${LATEST_RELEASES.map(
              (entry, idx) => `
              <div class="hig-row cl-row ${idx === 0 ? 'cl-row-latest' : ''}">
                <div class="cl-row-body">
                  <div class="cl-row-top">
                    <span class="cl-ver">v${escapeHtml(entry.version)}</span>
                    ${idx === 0 ? '<span class="cl-latest-tag">Latest</span>' : ''}
                    <span class="cl-date">${escapeHtml(entry.date)}</span>
                  </div>
                  <div class="cl-desc">${escapeHtml(shortSummary(entry.title || entry.summary, 86))}</div>
                </div>
              </div>
            `,
            ).join('')}
          </div>
        </div>
      </div>
      `,
      `
      .cl-canvas {
        display: flex;
        align-items: center;
        gap: 52px;
        padding: 56px 64px;
      }
      .cl-left {
        position: relative;
        z-index: 2;
        width: 440px;
        height: 100%;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .cl-copy {
        display: flex;
        flex-direction: column;
        gap: 18px;
      }
      .cl-headline {
        font-size: 60px;
      }
      .cl-sub {
        font-size: 19.5px;
      }
      .cl-right {
        position: relative;
        z-index: 2;
        flex: 1;
      }
      .cl-sheet {
        width: 100%;
      }
      .cl-row {
        padding: 24px 28px;
      }
      .cl-row-latest {
        background: rgba(255, 255, 255, 0.035);
      }
      .cl-row-body {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      .cl-row-top {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .cl-ver {
        font-size: 19px;
        font-weight: 600;
        letter-spacing: -0.02em;
        color: var(--label);
      }
      .cl-latest-tag {
        font-family: "Inter Variable", -apple-system, sans-serif;
        font-size: 11.5px;
        font-weight: 600;
        color: var(--apple-blue);
        background: rgba(10, 132, 255, 0.14);
        padding: 3px 9px;
        border-radius: 999px;
      }
      .cl-date {
        margin-left: auto;
        font-family: "Inter Variable", -apple-system, sans-serif;
        font-size: 13.5px;
        color: var(--label-tertiary);
        font-variant-numeric: tabular-nums;
      }
      .cl-desc {
        font-family: "Inter Variable", -apple-system, sans-serif;
        font-size: 15px;
        line-height: 1.44;
        color: var(--label-secondary);
      }
      `,
    ),
  },

  /* ------------------------------------------------------------------------
   * 5. SUPPORT — Apple Support Editorial Grouped Sheet
   * ------------------------------------------------------------------------ */
  {
    file: 'og-support.png',
    html: wrapPage(
      `
      <div class="canvas sup-canvas">
        <div class="studio-light"></div>

        <div class="sup-left">
          <div class="brand-lockup">
            <img class="app-icon" src="${assets.mintIcon}" width="44" height="44" alt="Mint" />
            <span class="brand-wordmark">Mint</span>
            <span class="brand-sep">/</span>
            <span class="brand-section">Support</span>
          </div>

          <div class="sup-copy">
            <h1 class="display sup-headline">
              Native playback,<br /><span class="display-muted">explained.</span>
            </h1>
            <p class="subhead sup-sub">
              Straight answers on official SDKs, TIDAL, WASAPI output, and lyrics.
            </p>
          </div>

          <div class="eyebrow">Documentation &amp; FAQ</div>
        </div>

        <div class="sup-right">
          <div class="hig-group">
            <div class="hig-row sup-row">
              <div class="sup-icon-box">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="10 8 16 12 10 16 10 8" fill="currentColor" stroke="none"/></svg>
              </div>
              <div class="sup-text">
                <div class="sup-q">Zero YouTube proxy</div>
                <div class="sup-a">Every platform plays through its own official SDK or protocol.</div>
              </div>
            </div>
            <div class="hig-row sup-row">
              <div class="sup-icon-box">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 12v0M8 8v8M12 5v14M16 9v6M20 12v0"/></svg>
              </div>
              <div class="sup-text">
                <div class="sup-q">Bit-perfect WASAPI</div>
                <div class="sup-a">32-bit float ManagedBass DSP with exclusive DAC output.</div>
              </div>
            </div>
            <div class="hig-row sup-row">
              <div class="sup-icon-box">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h12M4 12h16M4 17h9"/></svg>
              </div>
              <div class="sup-text">
                <div class="sup-q">5-tier synchronized lyrics</div>
                <div class="sup-a">ID3v2 SYLT, Apple Music TTML, YRC/QRC, AMLL, and LRCLIB.</div>
              </div>
            </div>
          </div>
        </div>
      </div>
      `,
      `
      .sup-canvas {
        display: flex;
        align-items: center;
        gap: 52px;
        padding: 56px 64px;
      }
      .sup-left {
        position: relative;
        z-index: 2;
        width: 440px;
        height: 100%;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .sup-copy {
        display: flex;
        flex-direction: column;
        gap: 18px;
      }
      .sup-headline {
        font-size: 58px;
      }
      .sup-sub {
        font-size: 19.5px;
      }
      .sup-right {
        position: relative;
        z-index: 2;
        flex: 1;
      }
      .sup-row {
        padding: 24px 26px;
        justify-content: flex-start;
        gap: 18px;
      }
      .sup-icon-box {
        width: 44px;
        height: 44px;
        border-radius: 12px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.1);
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--label);
        flex-shrink: 0;
      }
      .sup-text {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .sup-q {
        font-size: 18.5px;
        font-weight: 600;
        letter-spacing: -0.02em;
        color: var(--label);
      }
      .sup-a {
        font-family: "Inter Variable", -apple-system, sans-serif;
        font-size: 14.5px;
        line-height: 1.4;
        color: var(--label-secondary);
      }
      `,
    ),
  },

  /* ------------------------------------------------------------------------
   * 6. PRIVACY — Apple Privacy Centered Manifesto Card (apple.com/privacy)
   * ------------------------------------------------------------------------ */
  {
    file: 'og-privacy.png',
    html: wrapPage(
      `
      <div class="canvas priv-canvas">
        <div class="studio-light"></div>
        <div class="priv-glow"></div>

        <div class="priv-center">
          <div class="priv-badge">
            <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
              <rect x="4" y="11" width="16" height="10" rx="3" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
          </div>

          <h1 class="display priv-headline">
            Privacy. <span class="display-muted">Built in.</span>
          </h1>

          <p class="subhead priv-sub">
            Your library, lyrics cache, and credentials stay sealed on your device.
          </p>

          <div class="hig-group priv-strip">
            <div class="priv-cell">
              <div class="priv-k">Credentials</div>
              <div class="priv-v">DPAPI &amp; Keychain</div>
            </div>
            <div class="priv-cell">
              <div class="priv-k">Local IPC</div>
              <div class="priv-v">127.0.0.1 Auth</div>
            </div>
            <div class="priv-cell">
              <div class="priv-k">Updates</div>
              <div class="priv-v">Minisign Verified</div>
            </div>
            <div class="priv-cell">
              <div class="priv-k">Business Model</div>
              <div class="priv-v">Zero Ads</div>
            </div>
          </div>

          <div class="priv-foot">
            <img class="app-icon" src="${assets.mintIcon}" width="22" height="22" alt="Mint" />
            <span>Mint Privacy</span>
          </div>
        </div>
      </div>
      `,
      `
      .priv-canvas {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 48px 72px;
      }
      .priv-glow {
        position: absolute;
        top: 64px;
        left: 50%;
        transform: translateX(-50%);
        width: 380px;
        height: 200px;
        background: radial-gradient(circle, rgba(48, 209, 88, 0.12) 0%, rgba(0, 0, 0, 0) 70%);
        filter: blur(42px);
        pointer-events: none;
      }
      .priv-center {
        position: relative;
        z-index: 2;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        width: 100%;
      }
      .priv-badge {
        width: 88px;
        height: 88px;
        border-radius: 24px;
        background: linear-gradient(180deg, rgba(255, 255, 255, 0.09), rgba(255, 255, 255, 0.03));
        border: 1px solid rgba(255, 255, 255, 0.14);
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.24),
          0 20px 50px rgba(0, 0, 0, 0.75);
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--label);
        margin-bottom: 26px;
      }
      .priv-headline {
        font-size: 64px;
      }
      .priv-sub {
        margin-top: 14px;
        font-size: 20.5px;
        max-width: 680px;
      }
      .priv-strip {
        margin-top: 40px;
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        width: 880px;
      }
      .priv-cell {
        padding: 18px 22px;
        text-align: left;
      }
      .priv-cell + .priv-cell {
        border-left: 1px solid var(--hairline);
      }
      .priv-k {
        font-family: "Inter Variable", -apple-system, sans-serif;
        font-size: 12.5px;
        font-weight: 500;
        color: var(--label-tertiary);
      }
      .priv-v {
        margin-top: 5px;
        font-size: 16.5px;
        font-weight: 600;
        letter-spacing: -0.02em;
        color: var(--label);
      }
      .priv-foot {
        margin-top: 28px;
        display: inline-flex;
        align-items: center;
        gap: 9px;
        font-family: "Inter Variable", -apple-system, sans-serif;
        font-size: 14.5px;
        font-weight: 500;
        color: var(--label-secondary);
      }
      `,
    ),
  },
];

function findBrowserExecutable() {
  const candidates = [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('Could not find Microsoft Edge or Google Chrome executable for OG rendering.');
}

const CDP_PORT = 9277;
const tempRoot = path.join(websiteRoot, '.og-render-tmp-' + Date.now());
const profileDir = path.join(tempRoot, 'profile');
await mkdir(profileDir, { recursive: true });

const browserExe = findBrowserExecutable();
const browser = spawn(
  browserExe,
  [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${profileDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu-sandbox',
    '--force-device-scale-factor=1',
    '--window-size=1200,630',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

let socket;
try {
  let pages;
  for (let i = 0; i < 60; i++) {
    try {
      pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
      if (pages.some((p) => p.type === 'page')) break;
    } catch {}
    await delay(100);
  }
  const page = pages?.find((p) => p.type === 'page');
  if (!page) throw new Error('Headless browser did not open a page');

  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });

  const pending = new Map();
  let seq = 0;
  socket.addEventListener('message', ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id) {
      const cb = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? cb.reject(new Error(JSON.stringify(msg.error))) : cb.resolve(msg.result);
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1200,
    height: 630,
    deviceScaleFactor: 1,
    mobile: false,
  });

  const onlyArg = process.argv.find((arg) => arg.startsWith('--only='));
  const onlyFiles = onlyArg
    ? new Set(
        onlyArg
          .slice('--only='.length)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      )
    : null;
  const targetCards = onlyFiles ? CARDS.filter((card) => onlyFiles.has(card.file)) : CARDS;

  for (const card of targetCards) {
    const htmlFile = path.join(tempRoot, card.file.replace(/\.png$/, '.html'));
    await writeFile(htmlFile, card.html, 'utf8');
    const fileUrl = 'file:///' + htmlFile.replace(/\\/g, '/');

    await send('Page.navigate', { url: fileUrl });
    await delay(450);

    await send('Runtime.evaluate', {
      expression: `(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map(img => img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; })));
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      })()`,
      awaitPromise: true,
    });

    const { data } = await send('Page.captureScreenshot', {
      format: 'png',
      clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 },
    });

    const outPath = path.join(publicDir, card.file);
    await writeFile(outPath, Buffer.from(data, 'base64'));
    console.log(`Generated ${card.file} (${Math.round(Buffer.from(data, 'base64').length / 1024)} KB)`);
  }
} finally {
  try {
    socket?.close();
  } catch {}
  try {
    browser.kill();
  } catch {}
  await delay(250);
  await rm(tempRoot, { recursive: true, force: true }).catch(() => {});
}
