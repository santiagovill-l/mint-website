import { spawn, execSync } from 'node:child_process';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const websiteRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(websiteRoot, '..');
const webRoot = path.join(repoRoot, 'web');
const outDir = path.join(websiteRoot, 'public', 'mockups');
const artDir = path.join(outDir, 'art');
const profileDir = path.join(repoRoot, 'artifacts', 'website-mockups-profile-' + Date.now());

await mkdir(artDir, { recursive: true });
await mkdir(profileDir, { recursive: true });

// Clean up light-mode captures since showcase is dark-only immersive
for (const old of [
  'mint-calico-light.webp',
  'mint-nova-light.webp',
  'mint-mojave-light.webp',
  'mint-mavericks-light.webp',
  'mint-audio-eq.webp',
  'mint-lyrics-settings.webp',
]) {
  await rm(path.join(outDir, old), { force: true });
}

const realArtSpecs = [
  { file: 'not-allowed.jpg', query: 'TV Girl Not Allowed Who Really Cares' },
  { file: 'blonde.jpg', query: 'Frank Ocean Nights Blonde' },
  { file: 'starboy.jpg', query: 'The Weeknd Starboy' },
  { file: 'currents.jpg', query: 'Tame Impala The Less I Know The Better Currents' },
  { file: 'tpab.jpg', query: 'Kendrick Lamar Alright To Pimp a Butterfly' },
  { file: 'ram.jpg', query: 'Daft Punk Instant Crush Random Access Memories' },
];

async function ensureRealAlbumArt(spec) {
  const dest = path.join(artDir, spec.file);
  try {
    const info = await stat(dest);
    if (info.size > 10_000) return;
  } catch {}

  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(spec.query)}&entity=song&limit=5`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw Error(`iTunes search failed (${res.status}) for ${spec.query}`);
  const data = await res.json();
  const hit = (data.results ?? []).find((r) => typeof r.artworkUrl100 === 'string');
  if (!hit) throw Error(`No artwork found for ${spec.query}`);
  const hiResUrl = hit.artworkUrl100.replace(/100x100bb/i, '1200x1200bb');
  const imgRes = await fetch(hiResUrl, { signal: AbortSignal.timeout(15000) });
  if (!imgRes.ok) throw Error(`Artwork download failed (${imgRes.status}) for ${hiResUrl}`);
  const buf = Buffer.from(await imgRes.arrayBuffer());
  await writeFile(dest, buf);
}

for (const spec of realArtSpecs) {
  await ensureRealAlbumArt(spec);
}

async function readDataUrl(filePath, mime) {
  const buf = await readFile(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

const artData = {
  notAllowed: await readDataUrl(path.join(artDir, 'not-allowed.jpg'), 'image/jpeg'),
  blonde: await readDataUrl(path.join(artDir, 'blonde.jpg'), 'image/jpeg'),
  starboy: await readDataUrl(path.join(artDir, 'starboy.jpg'), 'image/jpeg'),
  currents: await readDataUrl(path.join(artDir, 'currents.jpg'), 'image/jpeg'),
  tpab: await readDataUrl(path.join(artDir, 'tpab.jpg'), 'image/jpeg'),
  ram: await readDataUrl(path.join(artDir, 'ram.jpg'), 'image/jpeg'),
};
const mintLogoDataUrl = await readDataUrl(
  path.join(repoRoot, 'design', 'brand-kit', '02-Vector-PNG', 'icon-128.png'),
  'image/png',
);

const PORT = 5189;
const CDP_PORT = 9261;
const BASE_URL = `http://localhost:${PORT}/`;

const reachable = async () => {
  try {
    const res = await fetch(BASE_URL, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
};

let server = null;
if (!(await reachable())) {
  server = spawn('cmd.exe', ['/c', `pnpm dev --port ${PORT} --strictPort`], {
    cwd: webRoot,
    stdio: 'ignore',
    windowsHide: true,
  });
  let up = false;
  for (let i = 0; i < 80; i++) {
    if (await reachable()) {
      up = true;
      break;
    }
    await delay(250);
  }
  if (!up) throw Error(`Vite dev server did not start on localhost:${PORT}`);
}

const browser = spawn(
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${profileDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1440,900',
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
  if (!page) throw Error('Headless Edge did not open a page');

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
      msg.error ? cb.reject(Error(JSON.stringify(msg.error))) : cb.resolve(msg.result);
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });

  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (res.exceptionDetails) {
      throw Error(JSON.stringify(res.exceptionDetails));
    }
    return res.result?.value;
  };

  const shot = async (filename) => {
    const res = await send('Page.captureScreenshot', {
      format: 'webp',
      quality: 98,
      fromSurface: true,
    });
    await writeFile(path.join(outDir, filename), Buffer.from(res.data, 'base64'));
    console.log(`Captured ${filename}`);
  };

  const load = async (url, selector = '#app > *') => {
    await send('Page.navigate', { url });
    for (let i = 0; i < 120; i++) {
      if (await evaluate(`!!document.querySelector(${JSON.stringify(selector)})`)) return;
      await delay(100);
    }
    throw Error(`Timed out waiting for ${selector} at ${url}`);
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 2,
    mobile: false,
  });

  await load(`${BASE_URL}#/am/home`);

  const seedPayload = JSON.stringify({ artData, mintLogoDataUrl });

  const applySeedScript = `(async () => {
    const { artData, mintLogoDataUrl } = ${seedPayload};
    const { useSettingsStore } = await import('/src/stores/settings.ts');
    const { useProvidersStore } = await import('/src/stores/providers.ts');
    const { useCatalogStore } = await import('/src/stores/catalog.ts');
    const { useHistoryStore } = await import('/src/stores/history.ts');
    const { usePlaylistsStore } = await import('/src/stores/playlists.ts');
    const { usePlaybackStore } = await import('/src/stores/playback.ts');
    const { useLyricsStore } = await import('/src/stores/lyrics.ts');
    const { useAudioLabStore } = await import('/src/stores/audioLab.ts');
    const { useAccountStore } = await import('/src/stores/account.ts');
    const { useImmersiveStore } = await import('/src/stores/immersive.ts');
    const { bridge } = await import('/src/bridge/ipc.ts');

    // Sign in as Mint with official Mint logo
    localStorage.setItem('mint_session', JSON.stringify({
      user: {
        id: 'mint-official',
        email: 'hello@mint.audio',
        user_metadata: {
          full_name: 'Mint',
          username: 'mint',
          avatar_url: mintLogoDataUrl,
        },
      },
      expires_at: Math.floor(Date.now() / 1000) + 86400 * 30,
    }));
    window.dispatchEvent(new CustomEvent('mint-auth-changed'));

    const account = useAccountStore();
    account.session = { signedIn: true, status: 'signedIn', userId: 'mint-official', email: 'hello@mint.audio' };
    account.profile = { userId: 'mint-official', username: 'mint', displayName: 'Mint', visibility: 'public' };

    const providersList = [
      { id: 'local', name: 'Local Files', auth: 'notRequired', capabilities: ['Search', 'Library', 'Playback', 'LocalPlayback', 'Lyrics', 'Lossless'] },
      { id: 'spotify', name: 'Spotify', auth: 'authenticated', capabilities: ['Search', 'Library', 'Playlists', 'Playback', 'RequiresAuthentication'] },
      { id: 'applemusic', name: 'Apple Music', auth: 'authenticated', capabilities: ['Search', 'Library', 'Playlists', 'Playback', 'Lyrics', 'Lossless', 'RequiresAuthentication'] },
      { id: 'ytmusic', name: 'YouTube Music', auth: 'authenticated', capabilities: ['Search', 'Library', 'Playlists', 'Playback', 'AnonymousCatalog'] },
      { id: 'soundcloud', name: 'SoundCloud', auth: 'authenticated', capabilities: ['Search', 'Playlists', 'Playback', 'RequiresAuthentication'] },
    ];

    const songs = [
      { id: 'wrc-4', providerId: 'applemusic', type: 'song', title: 'Not Allowed', artist: 'TV Girl', album: 'Who Really Cares', durationMs: 168000, artworkUrl: artData.notAllowed, isPlayable: true, native: { albumId: 'alb-wrc', isrc: 'QZTAS1600004' } },
      { id: 'blonde-14', providerId: 'applemusic', type: 'song', title: 'Nights', artist: 'Frank Ocean', album: 'Blonde', durationMs: 307000, artworkUrl: artData.blonde, isPlayable: true, native: { albumId: 'alb-blonde', isrc: 'QZ5C81600014' } },
      { id: 'starboy-1', providerId: 'spotify', type: 'song', title: 'Starboy', artist: 'The Weeknd, Daft Punk', album: 'Starboy', durationMs: 230000, artworkUrl: artData.starboy, isPlayable: true, native: { albumId: 'alb-starboy', isrc: 'USUG11600976' } },
      { id: 'currents-7', providerId: 'local', type: 'song', title: 'The Less I Know The Better', artist: 'Tame Impala', album: 'Currents', durationMs: 216000, artworkUrl: artData.currents, isPlayable: true, native: { albumId: 'alb-currents', isrc: 'AUUM71500303' } },
      { id: 'tpab-7', providerId: 'ytmusic', type: 'song', title: 'Alright', artist: 'Kendrick Lamar', album: 'To Pimp a Butterfly', durationMs: 219000, artworkUrl: artData.tpab, isPlayable: true, native: { albumId: 'alb-tpab', isrc: 'USUM71502496' } },
      { id: 'ram-5', providerId: 'soundcloud', type: 'song', title: 'Instant Crush', artist: 'Daft Punk, Julian Casablancas', album: 'Random Access Memories', durationMs: 337000, artworkUrl: artData.ram, isPlayable: true, native: { albumId: 'alb-ram', isrc: 'USQX91300105' } },
    ];

    const albums = [
      { id: 'alb-wrc', providerId: 'applemusic', type: 'album', title: 'Who Really Cares', artist: 'TV Girl', album: 'Who Really Cares', durationMs: null, artworkUrl: artData.notAllowed, isPlayable: true },
      { id: 'alb-blonde', providerId: 'applemusic', type: 'album', title: 'Blonde', artist: 'Frank Ocean', album: 'Blonde', durationMs: null, artworkUrl: artData.blonde, isPlayable: true },
      { id: 'alb-starboy', providerId: 'spotify', type: 'album', title: 'Starboy', artist: 'The Weeknd', album: 'Starboy', durationMs: null, artworkUrl: artData.starboy, isPlayable: true },
      { id: 'alb-currents', providerId: 'local', type: 'album', title: 'Currents', artist: 'Tame Impala', album: 'Currents', durationMs: null, artworkUrl: artData.currents, isPlayable: true },
      { id: 'alb-tpab', providerId: 'ytmusic', type: 'album', title: 'To Pimp a Butterfly', artist: 'Kendrick Lamar', album: 'To Pimp a Butterfly', durationMs: null, artworkUrl: artData.tpab, isPlayable: true },
      { id: 'alb-ram', providerId: 'soundcloud', type: 'album', title: 'Random Access Memories', artist: 'Daft Punk', album: 'Random Access Memories', durationMs: null, artworkUrl: artData.ram, isPlayable: true },
    ];

    const mixes = [
      { id: 'mint-top-rated', title: 'My Top Rated', description: 'TV Girl, Frank Ocean & Tame Impala', coverStyle: 'top-rated', coverTitle: 'top\\nrated.', items: [songs[0], songs[1], songs[3], songs[2]], artwork: [artData.notAllowed, artData.blonde, artData.currents, artData.starboy] },
      { id: 'mint-slice-of-life', title: 'Slice of Life', description: 'Recent favorites and music around them.', coverStyle: 'slice-of-life', coverTitle: 'SLICE\\nOF LIFE', items: [songs[0], songs[3], songs[1], songs[5]], artwork: [artData.notAllowed, artData.currents, artData.blonde, artData.ram] },
      { id: 'mint-random', title: 'Random', description: 'A daily shuffle from your available music.', coverStyle: 'random', coverTitle: 'RANDOM', items: [songs[2], songs[5], songs[4], songs[1]], artwork: [artData.starboy, artData.ram, artData.tpab, artData.blonde] },
      { id: 'mint-personal-station', title: 'Personal Station', description: 'A station shaped by your listening.', coverStyle: 'personal-station', coverTitle: 'PERSONAL\\nSTATION', items: [songs[1], songs[0], songs[3], songs[4]], artwork: [artData.blonde, artData.notAllowed, artData.currents, artData.tpab] },
      { id: 'mint-best-of-tv-girl', title: 'Best of TV Girl', description: 'Inspired by Who Really Cares', coverStyle: 'artist', coverTitle: 'TV Girl', coverArtwork: artData.notAllowed, items: [songs[0], songs[1], songs[3]], artwork: [artData.notAllowed] },
    ];

    const playlistsList = [
      { id: 'pl-1', name: 'Late Night Rotation', artworkUrl: artData.notAllowed, items: songs.slice(0, 4).map((item, idx) => ({ id: 'e-' + idx, item })) },
      { id: 'pl-2', name: '24-bit Lossless', artworkUrl: artData.currents, items: [songs[3], songs[5], songs[0]].map((item, idx) => ({ id: 'l-' + idx, item })) },
      { id: 'pl-3', name: 'Midnight Drive', artworkUrl: artData.starboy, items: [songs[2], songs[1], songs[4]].map((item, idx) => ({ id: 'd-' + idx, item })) },
    ];

    bridge.listProviders = async () => providersList;
    bridge.getLibrary = async () => ({ songs, albums, playlists: [] });
    bridge.librarySections = async () => ({ songs, albums, playlists: [] });
    bridge.listPlaylists = async () => ({ playlists: playlistsList });
    bridge.lyrics = async () => ({
      ok: true,
      synced: true,
      estimated: false,
      granularity: 'character',
      visualGranularity: 'character',
      source: 'lyricsplus',
      provenance: { service: 'lyricsplus', upstream: 'Apple Music', credits: [] },
      language: 'en',
      instrumental: false,
      reason: null,
      retryAfterMs: null,
      lines: [
        { text: 'All by yourself, sitting alone', startMs: 0, endMs: 36000, tokens: [] },
        { text: 'I hope we’re still friends, yeah, I hope you don’t mind', startMs: 36000, endMs: 62000, tokens: [
          { text: 'I hope ', startMs: 36000, endMs: 41000, estimated: false },
          { text: 'we’re still ', startMs: 41000, endMs: 46000, estimated: false },
          { text: 'friends, ', startMs: 46000, endMs: 50000, estimated: false },
          { text: 'yeah, I hope ', startMs: 50000, endMs: 56000, estimated: false },
          { text: 'you don’t mind', startMs: 56000, endMs: 62000, estimated: false },
        ] },
        { text: 'All by yourself, sitting alone', startMs: 62000, endMs: 90000, tokens: [] },
        { text: 'Now I’m left to wonder what it is I’m not allowed to know', startMs: 90000, endMs: 124000, tokens: [] },
      ],
    });

    const settings = useSettingsStore();
    settings.settings.onboardingComplete = true;
    settings.settings.language = 'en-US';
    settings.settings.layout = 'calico';
    settings.settings.colorScheme = 'dark';
    settings.settings.player = 'comfy';
    settings.settings.immersive = 'solarium';
    settings.settings.playerImmersive = true;
    settings.settings.visual.ambientBackdrop.enabled = true;
    settings.settings.visual.ambientBackdrop.mode = 'immersive';
    settings.settings.visual.ambientBackdrop.pageImmersive = true;
    localStorage.setItem('mint.settings.v1', JSON.stringify(settings.settings));

    const providers = useProvidersStore();
    await providers.refresh();
    providers.libraryCache = {
      local: { songs: [songs[3]], albums: [albums[3]], playlists: [] },
      spotify: { songs: [songs[2]], albums: [albums[2]], playlists: [] },
      applemusic: { songs: [songs[0], songs[1]], albums: [albums[0], albums[1]], playlists: [] },
      ytmusic: { songs: [songs[4]], albums: [albums[4]], playlists: [] },
      soundcloud: { songs: [songs[5]], albums: [albums[5]], playlists: [] },
    };

    const playlists = usePlaylistsStore();
    playlists.playlists = playlistsList;
    playlists.loaded = true;

    const history = useHistoryStore();
    history.clear();
    for (const s of [...songs].reverse()) history.record(s);

    const catalog = useCatalogStore();
    catalog.loaded = true;
    catalog.discoveryLoading = false;
    catalog.library = [...songs, ...albums];
    catalog.albumIndex = Object.fromEntries(albums.map((a) => [a.providerId + ':' + a.id, a]));
    catalog.discoveryFeed = {
      hero: [albums[0]],
      sections: [{ id: 'recommended-albums', title: 'Albums for You', items: albums }],
      mixes,
      recommendedSongs: songs,
      recommendedAlbums: albums,
    };
    catalog.spotlight = songs[0];

    const playback = usePlaybackStore();
    playback.nowPlaying = songs[0];
    playback.queue = songs;
    playback.queueIndex = 0;
    playback.queueCount = songs.length;
    playback.status = 'paused';
    playback.durationMs = 168000;
    playback.positionMs = 48000;
    playback.isBitPerfect = false;
    playback.sampleRate = null;
    playback.bitDepth = null;

    const lab = useAudioLabStore();
    lab.loaded = true;
    lab.capabilities = { ...lab.capabilities, effects: true, effectIds: ['gain', 'eq', 'compressor', 'limiter', 'reverb'] };

    const setTrack = (idx, positionMs, animation) => {
      const track = songs[idx] || songs[0];
      playback.nowPlaying = track;
      playback.queueIndex = idx;
      playback.durationMs = track.durationMs;
      playback.positionMs = positionMs;
      playback.isBitPerfect = false;
      if (animation) settings.settings.visual.ambientBackdrop.animation = animation;
    };

    window.__mintCtrl = {
      settings,
      playback,
      immersive: useImmersiveStore(),
      lyrics: useLyricsStore(),
      songs,
      setTrack,
    };
  })()`;

  await evaluate(applySeedScript);
  await load(`${BASE_URL}?shot=3#/am/home`, '.shell');
  await evaluate(applySeedScript);
  await delay(1000);

  // 1. Calico Dark (Not Allowed — TV Girl)
  await evaluate(`
    window.__mintCtrl.settings.set('layout', 'calico');
    window.__mintCtrl.settings.set('player', 'comfy');
    window.__mintCtrl.settings.set('colorScheme', 'dark');
    window.__mintCtrl.setTrack(0, 48000);
  `);
  await delay(1100);
  await shot('mint-calico-dark.webp');

  // 2. Mint Nova Dark (Starboy — The Weeknd, Daft Punk) with Floating Island expanded
  await evaluate(`
    window.__mintCtrl.settings.set('layout', 'nova');
    window.__mintCtrl.settings.set('player', 'floating-island');
    window.__mintCtrl.setTrack(2, 68000, 'aurora');
  `);
  await delay(800);
  await evaluate(`
    document.querySelector('.nova-floating-island-wrapper')?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
  `);
  await delay(700);
  await shot('mint-nova-dark.webp');

  // 3. Mojave Dark (The Less I Know The Better — Tame Impala)
  await evaluate(`
    window.__mintCtrl.settings.set('layout', 'mojave');
    window.__mintCtrl.settings.set('player', 'comfy');
    window.__mintCtrl.setTrack(3, 84000, 'orbit');
  `);
  await delay(1100);
  await shot('mint-mojave-dark.webp');

  // 4. Mavericks Dark (Nights — Frank Ocean)
  await evaluate(`
    window.__mintCtrl.settings.set('layout', 'mavericks');
    window.__mintCtrl.setTrack(1, 134000, 'pulse');
  `);
  await delay(1100);
  await shot('mint-mavericks-dark.webp');

  // 5. Solarium Immersive with Lyrics open (Not Allowed — TV Girl)
  await evaluate(`
    window.__mintCtrl.setTrack(0, 48000);
    window.__mintCtrl.immersive.open();
  `);
  await delay(750);
  await evaluate(`document.querySelector('.immersive-dock button[title="Lyrics"]')?.click();`);
  await delay(750);
  await shot('mint-solarium.webp');
  await evaluate(`window.__mintCtrl.immersive.close();`);
  await delay(400);

  // 6. Equalizer & DSP Dark (Instant Crush — Daft Punk)
  await evaluate(`
    window.__mintCtrl.settings.set('layout', 'calico');
    window.__mintCtrl.settings.set('colorScheme', 'dark');
    window.__mintCtrl.setTrack(5, 112000, 'prism');
    location.hash = '/am/home?settings=1&section=equalizer';
  `);
  for (let i = 0; i < 60 && !(await evaluate(`!!document.querySelector('.eq-canvas')`)); i++) await delay(100);
  await delay(600);
  await shot('mint-audio-eq-dark.webp');

  await send('Browser.close');
} finally {
  try { socket?.close(); } catch {}
  try {
    if (browser.exitCode === null) execSync(`taskkill /PID ${browser.pid} /T /F`, { stdio: 'ignore' });
  } catch {}
  try {
    if (server && server.exitCode === null) execSync(`taskkill /PID ${server.pid} /T /F`, { stdio: 'ignore' });
  } catch {}
}
