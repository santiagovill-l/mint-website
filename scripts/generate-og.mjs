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
  mintIcon: await toDataUrl('brand/mint-app.svg', 'image/svg+xml'),
  calico: await toDataUrl('mockups/mint-calico-dark.webp', 'image/webp'),
  solarium: await toDataUrl('mockups/mint-solarium.webp', 'image/webp'),
  audioEq: await toDataUrl('mockups/mint-audio-eq-dark.webp', 'image/webp'),
  artNotAllowed: await toDataUrl('mockups/art/not-allowed.jpg', 'image/jpeg'),
};

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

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

  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  html, body {
    width: 1200px;
    height: 630px;
    overflow: hidden;
    background: #09090c;
    color: #f5f5f7;
    font-family: "Host Grotesk", "Inter Variable", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
  }

  .canvas {
    position: relative;
    width: 1200px;
    height: 630px;
    overflow: hidden;
    background: #09090c;
    display: flex;
    padding: 52px 58px;
  }

  /* Ambient WebGL2-style mesh gradients */
  .ambient {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
  }

  .blob {
    position: absolute;
    border-radius: 9999px;
    filter: blur(110px);
    opacity: 0.72;
  }

  /* Subtle grain overlay to prevent gradient banding */
  .grain {
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0.045;
    background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
    background-size: 180px 180px;
  }

  /* Outer subtle rim */
  .canvas::after {
    content: "";
    position: absolute;
    inset: 0;
    border: 1px solid rgba(255, 255, 255, 0.09);
    pointer-events: none;
  }

  /* Liquid glass primitives matching Mint main.css */
  .glass {
    background: linear-gradient(155deg, rgba(255, 255, 255, 0.11), rgba(255, 255, 255, 0.035));
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.24),
      inset 0 -1px 0 rgba(255, 255, 255, 0.05),
      0 24px 64px rgba(0, 0, 0, 0.42);
    backdrop-filter: saturate(185%) blur(24px);
    -webkit-backdrop-filter: saturate(185%) blur(24px);
    border: 1px solid rgba(255, 255, 255, 0.11);
  }

  .glass-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 15px;
    border-radius: 999px;
    background: linear-gradient(160deg, rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0.045));
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.24),
      0 8px 24px rgba(0, 0, 0, 0.24);
    border: 1px solid rgba(255, 255, 255, 0.12);
    font-family: "Inter Variable", sans-serif;
    font-size: 14px;
    font-weight: 500;
    color: rgba(245, 245, 247, 0.88);
    letter-spacing: -0.01em;
    white-space: nowrap;
  }

  .brand-row {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .app-icon {
    width: 52px;
    height: 52px;
    border-radius: 13px;
    box-shadow:
      0 14px 30px rgba(0, 0, 0, 0.45),
      0 0 0 1px rgba(255, 255, 255, 0.18);
  }

  .brand-name {
    font-size: 26px;
    font-weight: 700;
    letter-spacing: -0.03em;
    color: #ffffff;
  }

  .eyebrow-pill {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 12px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.09);
    border: 1px solid rgba(255, 255, 255, 0.14);
    font-family: "Inter Variable", sans-serif;
    font-size: 12.5px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: rgba(245, 245, 247, 0.84);
  }

  .dot-accent {
    width: 7px;
    height: 7px;
    border-radius: 999px;
    background: #fa233b;
    box-shadow: 0 0 12px rgba(250, 35, 59, 0.85);
  }

  .dot-green {
    width: 7px;
    height: 7px;
    border-radius: 999px;
    background: #30d158;
    box-shadow: 0 0 12px rgba(48, 209, 88, 0.85);
  }

  .headline {
    font-size: 56px;
    line-height: 1.04;
    font-weight: 700;
    letter-spacing: -0.04em;
    color: #ffffff;
  }

  .headline-accent {
    background: linear-gradient(125deg, #ffffff 15%, rgba(255, 255, 255, 0.72) 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }

  .subcopy {
    font-family: "Inter Variable", sans-serif;
    font-size: 19px;
    line-height: 1.48;
    font-weight: 400;
    color: rgba(245, 245, 247, 0.72);
    letter-spacing: -0.01em;
  }

  .pills-row {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .footer-url {
    font-family: "Inter Variable", sans-serif;
    font-size: 14px;
    font-weight: 500;
    color: rgba(245, 245, 247, 0.48);
    letter-spacing: 0.01em;
  }

  .left-col {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  .right-col {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .window-frame {
    border-radius: 18px;
    overflow: hidden;
    box-shadow:
      0 34px 80px rgba(0, 0, 0, 0.68),
      0 0 0 1px rgba(255, 255, 255, 0.18),
      inset 0 1px 0 rgba(255, 255, 255, 0.3);
    background: #0d0d11;
  }

  .window-frame img {
    display: block;
    width: 100%;
    height: auto;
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
  {
    file: 'og-mint.png',
    html: wrapPage(
      `
      <div class="canvas">
        <div class="ambient">
          <div class="blob" style="width:640px;height:640px;top:-220px;right:-80px;background:radial-gradient(circle,#d91b86 0%,rgba(217,27,134,0) 70%);"></div>
          <div class="blob" style="width:580px;height:580px;bottom:-220px;left:180px;background:radial-gradient(circle,#3457ff 0%,rgba(52,87,255,0) 70%);opacity:0.65;"></div>
          <div class="blob" style="width:420px;height:420px;top:60px;left:-140px;background:radial-gradient(circle,#fa233b 0%,rgba(250,35,59,0) 70%);opacity:0.42;"></div>
        </div>
        <div class="grain"></div>

        <div class="left-col" style="width: 530px; padding-right: 28px;">
          <div class="brand-row">
            <img class="app-icon" src="${assets.mintIcon}" alt="Mint" />
            <span class="brand-name">Mint</span>
            <span class="eyebrow-pill" style="margin-left: 4px;"><span class="dot-accent"></span>${escapeHtml(VERSION)}</span>
          </div>

          <div style="display:flex;flex-direction:column;gap:18px;margin-top:8px;">
            <h1 class="headline">Every platform,<br /><span class="headline-accent">played natively.</span></h1>
            <p class="subcopy">Local bit-perfect audio, Spotify, Apple Music, YouTube Music &amp; SoundCloud in one universal queue.</p>
          </div>

          <div style="display:flex;flex-direction:column;gap:16px;">
            <div class="pills-row">
              <span class="glass-pill">32-bit DSP</span>
              <span class="glass-pill">Karaoke Lyrics</span>
              <span class="glass-pill">Free &amp; Ad-Free</span>
            </div>
            <div class="footer-url">getmint.studio · Windows 10 &amp; 11 · macOS &amp; Linux Preview</div>
          </div>
        </div>

        <div class="right-col" style="flex:1;">
          <div class="mockup-stage">
            <div class="window-frame main-window">
              <img src="${assets.calico}" alt="Mint Desktop" />
            </div>
            <div class="glass floating-island">
              <img class="island-art" src="${assets.artNotAllowed}" alt="" />
              <div class="island-meta">
                <div class="island-title">Not Allowed</div>
                <div class="island-sub">TV Girl · 24-bit / 192 kHz WASAPI</div>
              </div>
              <div class="island-bars">
                <span style="height:10px"></span>
                <span style="height:18px"></span>
                <span style="height:13px"></span>
                <span style="height:16px"></span>
              </div>
            </div>
          </div>
        </div>
      </div>
      `,
      `
      .mockup-stage {
        position: relative;
        width: 590px;
        height: 440px;
        margin-right: -46px;
      }
      .main-window {
        position: absolute;
        top: 12px;
        left: 16px;
        width: 620px;
        transform: perspective(1200px) rotateY(-5deg) rotateX(1.5deg);
      }
      .floating-island {
        position: absolute;
        left: -14px;
        bottom: 18px;
        display: flex;
        align-items: center;
        gap: 13px;
        padding: 11px 16px 11px 12px;
        border-radius: 18px;
        background: linear-gradient(155deg, rgba(24, 24, 30, 0.86), rgba(14, 14, 19, 0.78));
      }
      .island-art {
        width: 44px;
        height: 44px;
        border-radius: 10px;
        object-fit: cover;
        box-shadow: 0 6px 16px rgba(0,0,0,0.45);
      }
      .island-meta {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .island-title {
        font-size: 15px;
        font-weight: 600;
        color: #ffffff;
        letter-spacing: -0.02em;
      }
      .island-sub {
        font-family: "Inter Variable", sans-serif;
        font-size: 12.5px;
        color: rgba(245, 245, 247, 0.68);
      }
      .island-bars {
        display: flex;
        align-items: flex-end;
        gap: 3px;
        margin-left: 10px;
        height: 18px;
      }
      .island-bars span {
        width: 3px;
        border-radius: 99px;
        background: #fa233b;
      }
      `,
    ),
  },

  {
    file: 'og-features.png',
    html: wrapPage(
      `
      <div class="canvas">
        <div class="ambient">
          <div class="blob" style="width:620px;height:620px;top:-180px;right:-60px;background:radial-gradient(circle,#7b2ff7 0%,rgba(123,47,247,0) 70%);"></div>
          <div class="blob" style="width:520px;height:520px;bottom:-180px;right:200px;background:radial-gradient(circle,#fa233b 0%,rgba(250,35,59,0) 70%);opacity:0.55;"></div>
          <div class="blob" style="width:440px;height:440px;top:120px;left:-140px;background:radial-gradient(circle,#2d4cff 0%,rgba(45,76,255,0) 70%);opacity:0.45;"></div>
        </div>
        <div class="grain"></div>

        <div class="left-col" style="width: 520px; padding-right: 26px;">
          <div class="brand-row">
            <img class="app-icon" src="${assets.mintIcon}" alt="Mint" />
            <span class="brand-name">Mint</span>
            <span class="eyebrow-pill" style="margin-left: 4px;"><span class="dot-accent"></span>Features</span>
          </div>

          <div style="display:flex;flex-direction:column;gap:18px;">
            <h1 class="headline" style="font-size:52px;">32-bit float DSP.<br /><span class="headline-accent">Syllable-synced lyrics.</span></h1>
            <p class="subcopy">ManagedBass audio engine, bit-perfect WASAPI output, AutoMix BPM analysis, and 4 native desktop shells.</p>
          </div>

          <div style="display:flex;flex-direction:column;gap:16px;">
            <div class="pills-row">
              <span class="glass-pill">ManagedBass EQ</span>
              <span class="glass-pill">WASAPI Exclusive</span>
              <span class="glass-pill">Solarium Lyrics</span>
            </div>
            <div class="footer-url">getmint.studio/features</div>
          </div>
        </div>

        <div class="right-col" style="flex:1;">
          <div class="layered-stage">
            <div class="window-frame back-shot">
              <img src="${assets.solarium}" alt="Mint Solarium Lyrics" />
            </div>
            <div class="window-frame front-shot">
              <img src="${assets.audioEq}" alt="Mint 10-band EQ" />
            </div>
          </div>
        </div>
      </div>
      `,
      `
      .layered-stage {
        position: relative;
        width: 580px;
        height: 470px;
        margin-right: -36px;
      }
      .back-shot {
        position: absolute;
        top: 0;
        right: 0;
        width: 470px;
        opacity: 0.96;
      }
      .front-shot {
        position: absolute;
        bottom: 4px;
        left: 0;
        width: 470px;
        box-shadow:
          0 38px 90px rgba(0, 0, 0, 0.78),
          0 0 0 1px rgba(255, 255, 255, 0.22);
      }
      `,
    ),
  },

  {
    file: 'og-download.png',
    html: wrapPage(
      `
      <div class="canvas" style="flex-direction:column;justify-content:space-between;">
        <div class="ambient">
          <div class="blob" style="width:680px;height:680px;top:-280px;left:260px;background:radial-gradient(circle,#d91b86 0%,rgba(217,27,134,0) 70%);opacity:0.6;"></div>
          <div class="blob" style="width:580px;height:580px;bottom:-260px;right:-80px;background:radial-gradient(circle,#3457ff 0%,rgba(52,87,255,0) 70%);opacity:0.62;"></div>
          <div class="blob" style="width:460px;height:460px;bottom:-180px;left:-100px;background:radial-gradient(circle,#fa233b 0%,rgba(250,35,59,0) 70%);opacity:0.4;"></div>
        </div>
        <div class="grain"></div>

        <div style="position:relative;z-index:2;display:flex;align-items:center;justify-content:space-between;">
          <div class="brand-row">
            <img class="app-icon" src="${assets.mintIcon}" alt="Mint" />
            <span class="brand-name">Mint</span>
            <span class="eyebrow-pill" style="margin-left:4px;"><span class="dot-green"></span>Download · ${escapeHtml(VERSION)}</span>
          </div>
          <span class="glass-pill">Free forever · Zero ads</span>
        </div>

        <div style="position:relative;z-index:2;display:flex;flex-direction:column;gap:14px;max-width:860px;">
          <h1 class="headline" style="font-size:60px;">High-fidelity music,<br /><span class="headline-accent">ready for desktop.</span></h1>
          <p class="subcopy" style="font-size:20px;">Self-contained installer with the .NET 10 ManagedBass audio engine and signed automatic updates.</p>
        </div>

        <div style="position:relative;z-index:2;display:grid;grid-template-columns:1.25fr 1fr 1fr;gap:18px;">
          <div class="glass os-card os-primary">
            <div class="os-top">
              <span class="os-name">Windows</span>
              <span class="os-badge primary-badge">Recommended</span>
            </div>
            <div class="os-req">Windows 10 &amp; 11 · x64</div>
            <div class="os-file">${escapeHtml(release.downloads.windows.size)} · SHA-256 verified</div>
          </div>

          <div class="glass os-card">
            <div class="os-top">
              <span class="os-name">macOS</span>
              <span class="os-badge">Preview</span>
            </div>
            <div class="os-req">macOS 12+ · Apple Silicon</div>
            <div class="os-file">${escapeHtml(release.downloads.macos.size)} · .dmg installer</div>
          </div>

          <div class="glass os-card">
            <div class="os-top">
              <span class="os-name">Linux</span>
              <span class="os-badge">Preview</span>
            </div>
            <div class="os-req">x86_64 · AppImage &amp; .deb</div>
            <div class="os-file">${escapeHtml(release.downloads['linux-deb'].size)} · glibc 2.35+</div>
          </div>
        </div>

        <div class="footer-url" style="position:relative;z-index:2;">getmint.studio/download</div>
      </div>
      `,
      `
      .os-card {
        border-radius: 20px;
        padding: 20px 22px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .os-primary {
        background: linear-gradient(155deg, rgba(255, 255, 255, 0.16), rgba(250, 35, 59, 0.08));
        border-color: rgba(255, 255, 255, 0.24);
      }
      .os-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .os-name {
        font-size: 22px;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: #ffffff;
      }
      .os-badge {
        font-family: "Inter Variable", sans-serif;
        font-size: 11.5px;
        font-weight: 600;
        padding: 4px 10px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.1);
        color: rgba(245, 245, 247, 0.82);
        border: 1px solid rgba(255, 255, 255, 0.12);
      }
      .primary-badge {
        background: rgba(250, 35, 59, 0.22);
        color: #ff9aa6;
        border-color: rgba(250, 35, 59, 0.42);
      }
      .os-req {
        font-family: "Inter Variable", sans-serif;
        font-size: 14.5px;
        color: rgba(245, 245, 247, 0.74);
      }
      .os-file {
        font-family: "Inter Variable", sans-serif;
        font-size: 13px;
        color: rgba(245, 245, 247, 0.48);
        margin-top: 2px;
      }
      `,
    ),
  },

  {
    file: 'og-changelog.png',
    html: wrapPage(
      `
      <div class="canvas">
        <div class="ambient">
          <div class="blob" style="width:600px;height:600px;top:-200px;right:-100px;background:radial-gradient(circle,#3457ff 0%,rgba(52,87,255,0) 70%);opacity:0.65;"></div>
          <div class="blob" style="width:540px;height:540px;bottom:-220px;left:140px;background:radial-gradient(circle,#d91b86 0%,rgba(217,27,134,0) 70%);opacity:0.55;"></div>
        </div>
        <div class="grain"></div>

        <div class="left-col" style="width: 500px; padding-right: 32px;">
          <div class="brand-row">
            <img class="app-icon" src="${assets.mintIcon}" alt="Mint" />
            <span class="brand-name">Mint</span>
            <span class="eyebrow-pill" style="margin-left: 4px;"><span class="dot-accent"></span>Changelog</span>
          </div>

          <div style="display:flex;flex-direction:column;gap:18px;">
            <h1 class="headline" style="font-size:54px;">Release notes<br /><span class="headline-accent">&amp; updates.</span></h1>
            <p class="subcopy">Every milestone across Mint's Tauri shell, ManagedBass DSP engine, karaoke lyrics, and security.</p>
          </div>

          <div class="footer-url">getmint.studio/changelog · Latest ${escapeHtml(VERSION)}</div>
        </div>

        <div class="right-col" style="flex:1;">
          <div class="release-stack">
            ${LATEST_RELEASES.map(
              (entry, idx) => `
              <div class="glass release-row ${idx === 0 ? 'release-latest' : ''}">
                <div class="release-head">
                  <span class="release-ver">v${escapeHtml(entry.version)}</span>
                  <span class="release-date">${escapeHtml(entry.date)}</span>
                </div>
                <div class="release-title">${escapeHtml(entry.title || entry.summary || 'Mint Desktop Release')}</div>
              </div>
            `,
            ).join('')}
          </div>
        </div>
      </div>
      `,
      `
      .release-stack {
        display: flex;
        flex-direction: column;
        gap: 16px;
        width: 100%;
      }
      .release-row {
        border-radius: 20px;
        padding: 20px 24px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .release-latest {
        background: linear-gradient(155deg, rgba(255, 255, 255, 0.15), rgba(250, 35, 59, 0.08));
        border-color: rgba(255, 255, 255, 0.24);
      }
      .release-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .release-ver {
        font-size: 19px;
        font-weight: 700;
        color: #ffffff;
        letter-spacing: -0.02em;
      }
      .release-date {
        font-family: "Inter Variable", sans-serif;
        font-size: 13.5px;
        color: rgba(245, 245, 247, 0.56);
      }
      .release-title {
        font-family: "Inter Variable", sans-serif;
        font-size: 15.5px;
        line-height: 1.4;
        color: rgba(245, 245, 247, 0.8);
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      `,
    ),
  },

  {
    file: 'og-support.png',
    html: wrapPage(
      `
      <div class="canvas">
        <div class="ambient">
          <div class="blob" style="width:580px;height:580px;top:-200px;right:-80px;background:radial-gradient(circle,#7b2ff7 0%,rgba(123,47,247,0) 70%);opacity:0.6;"></div>
          <div class="blob" style="width:520px;height:520px;bottom:-220px;left:180px;background:radial-gradient(circle,#fa233b 0%,rgba(250,35,59,0) 70%);opacity:0.48;"></div>
        </div>
        <div class="grain"></div>

        <div class="left-col" style="width: 500px; padding-right: 32px;">
          <div class="brand-row">
            <img class="app-icon" src="${assets.mintIcon}" alt="Mint" />
            <span class="brand-name">Mint</span>
            <span class="eyebrow-pill" style="margin-left: 4px;"><span class="dot-accent"></span>Support &amp; FAQ</span>
          </div>

          <div style="display:flex;flex-direction:column;gap:18px;">
            <h1 class="headline" style="font-size:54px;">Native playback,<br /><span class="headline-accent">explained.</span></h1>
            <p class="subcopy">Everything about official provider SDKs, bit-perfect WASAPI output, lyrics timing, and local storage.</p>
          </div>

          <div class="footer-url">getmint.studio/support</div>
        </div>

        <div class="right-col" style="flex:1;">
          <div class="faq-stack">
            <div class="glass faq-card">
              <div class="faq-q">Zero YouTube proxy</div>
              <div class="faq-a">Every platform plays via its own official SDK or protocol.</div>
            </div>
            <div class="glass faq-card">
              <div class="faq-q">Bit-perfect WASAPI</div>
              <div class="faq-a">Up to 24-bit / 192 kHz exclusive output with 32-bit float DSP.</div>
            </div>
            <div class="glass faq-card">
              <div class="faq-q">5-tier synchronized lyrics</div>
              <div class="faq-a">Embedded ID3v2 SYLT, TTML, YRC/QRC, AMLL &amp; LRCLIB cascade.</div>
            </div>
          </div>
        </div>
      </div>
      `,
      `
      .faq-stack {
        display: flex;
        flex-direction: column;
        gap: 16px;
        width: 100%;
      }
      .faq-card {
        border-radius: 20px;
        padding: 20px 24px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .faq-q {
        font-size: 20px;
        font-weight: 700;
        color: #ffffff;
        letter-spacing: -0.02em;
      }
      .faq-a {
        font-family: "Inter Variable", sans-serif;
        font-size: 15.5px;
        line-height: 1.42;
        color: rgba(245, 245, 247, 0.72);
      }
      `,
    ),
  },

  {
    file: 'og-privacy.png',
    html: wrapPage(
      `
      <div class="canvas">
        <div class="ambient">
          <div class="blob" style="width:580px;height:580px;top:-200px;right:-80px;background:radial-gradient(circle,#30d158 0%,rgba(48,209,88,0) 70%);opacity:0.42;"></div>
          <div class="blob" style="width:560px;height:560px;bottom:-220px;left:180px;background:radial-gradient(circle,#3457ff 0%,rgba(52,87,255,0) 70%);opacity:0.56;"></div>
        </div>
        <div class="grain"></div>

        <div class="left-col" style="width: 500px; padding-right: 32px;">
          <div class="brand-row">
            <img class="app-icon" src="${assets.mintIcon}" alt="Mint" />
            <span class="brand-name">Mint</span>
            <span class="eyebrow-pill" style="margin-left: 4px;"><span class="dot-green"></span>Privacy</span>
          </div>

          <div style="display:flex;flex-direction:column;gap:18px;">
            <h1 class="headline" style="font-size:54px;">Local-first<br /><span class="headline-accent">by design.</span></h1>
            <p class="subcopy">Your library, lyrics cache, and session tokens stay sealed on your machine. Zero ads, zero data brokers.</p>
          </div>

          <div class="footer-url">getmint.studio/privacy</div>
        </div>

        <div class="right-col" style="flex:1;">
          <div class="sec-grid">
            <div class="glass sec-card">
              <div class="sec-tag">MINT-02</div>
              <div class="sec-title">Windows DPAPI</div>
              <div class="sec-desc">Refresh tokens sealed at rest; zero localStorage secrets.</div>
            </div>
            <div class="glass sec-card">
              <div class="sec-tag">MINT-01</div>
              <div class="sec-title">Loopback IPC Auth</div>
              <div class="sec-desc">Constant-time token verification on 127.0.0.1.</div>
            </div>
            <div class="glass sec-card">
              <div class="sec-tag">INTEGRITY</div>
              <div class="sec-title">Signed Updates</div>
              <div class="sec-desc">minisign verification &amp; public SHA-256 checksums.</div>
            </div>
            <div class="glass sec-card">
              <div class="sec-tag">STORAGE</div>
              <div class="sec-title">On-Device Index</div>
              <div class="sec-desc">SQLite BPM &amp; lyrics cache live locally in AppData.</div>
            </div>
          </div>
        </div>
      </div>
      `,
      `
      .sec-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
        width: 100%;
      }
      .sec-card {
        border-radius: 20px;
        padding: 20px 22px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .sec-tag {
        font-family: "Inter Variable", sans-serif;
        font-size: 11.5px;
        font-weight: 700;
        letter-spacing: 0.08em;
        color: #30d158;
      }
      .sec-title {
        font-size: 20px;
        font-weight: 700;
        color: #ffffff;
        letter-spacing: -0.02em;
      }
      .sec-desc {
        font-family: "Inter Variable", sans-serif;
        font-size: 14px;
        line-height: 1.42;
        color: rgba(245, 245, 247, 0.7);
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

  for (const card of CARDS) {
    const htmlFile = path.join(tempRoot, card.file.replace(/\.png$/, '.html'));
    await writeFile(htmlFile, card.html, 'utf8');
    const fileUrl = 'file:///' + htmlFile.replace(/\\/g, '/');

    await send('Page.navigate', { url: fileUrl });
    await delay(450);

    // Wait for fonts and images to finish loading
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
