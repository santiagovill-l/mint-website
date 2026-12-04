import { computed, ref } from 'vue';

export type WebGLMotionStyle = 'mint' | 'aurora' | 'orbit' | 'pulse' | 'prism';

export interface MintTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  bpm: number;
  durationMs: number;
  defaultPositionMs: number;
  provider: string;
  artworkUrl: string;
  animatedArtworkUrl?: string;
  keyHsl: [number, number, number];
}

/**
 * Real tracks behind the real album covers in /mockups/art. Lyrics are never
 * bundled: they are resolved at runtime from LRCLIB (see useSyncedLyrics).
 */
export const MINT_TRACKS: MintTrack[] = [
  {
    id: 'mbdtf',
    title: 'Devil In A New Dress',
    artist: 'Kanye West',
    album: 'My Beautiful Dark Twisted Fantasy',
    bpm: 77,
    durationMs: 352000,
    defaultPositionMs: 102000,
    provider: 'Apple Music',
    artworkUrl: '/mockups/art/mbdtf.jpg',
    keyHsl: [355, 76, 48],
  },
  {
    id: 'papota',
    title: 'RE FORRO',
    artist: 'CA7RIEL & Paco Amoroso',
    album: 'PAPOTA',
    bpm: 118,
    durationMs: 185896,
    defaultPositionMs: 42000,
    provider: 'Apple Music',
    artworkUrl: '/mockups/art/papota.jpg',
    animatedArtworkUrl:
      'https://mvod.itunes.apple.com/itunes-assets/HLSVideo211/v4/79/c2/11/79c21134-dd73-14d2-1e42-63de41f9ac55/P1019357042_Anull_video_gr250_sdr_960x960-.mp4',
    keyHsl: [212, 82, 42],
  },
  {
    id: 'starboy',
    title: 'Starboy',
    artist: 'The Weeknd, Daft Punk',
    album: 'Starboy',
    bpm: 93,
    durationMs: 230000,
    defaultPositionMs: 68000,
    provider: 'Spotify',
    artworkUrl: '/mockups/art/starboy.jpg',
    keyHsl: [352, 72, 46],
  },
  {
    id: 'currents',
    title: 'The Less I Know The Better',
    artist: 'Tame Impala',
    album: 'Currents',
    bpm: 117,
    durationMs: 216000,
    defaultPositionMs: 84000,
    provider: 'Local FLAC',
    artworkUrl: '/mockups/art/currents.jpg',
    animatedArtworkUrl:
      'https://mvod.itunes.apple.com/itunes-assets/HLSMusic116/v4/6c/57/68/6c57687c-8f42-484f-89dc-67044258540b/P376780144_Anull_video_gr250_sdr_960x960_-.mp4',
    keyHsl: [275, 48, 42],
  },
  {
    id: 'blonde',
    title: 'Nights',
    artist: 'Frank Ocean',
    album: 'Blonde',
    bpm: 90,
    durationMs: 307000,
    defaultPositionMs: 134000,
    provider: 'Apple Music',
    artworkUrl: '/mockups/art/blonde.jpg',
    keyHsl: [152, 42, 42],
  },
  {
    id: 'ram',
    title: 'Instant Crush',
    artist: 'Daft Punk, Julian Casablancas',
    album: 'Random Access Memories',
    bpm: 110,
    durationMs: 337000,
    defaultPositionMs: 112000,
    provider: 'SoundCloud',
    artworkUrl: '/mockups/art/ram.jpg',
    animatedArtworkUrl:
      'https://mvod.itunes.apple.com/itunes-assets/HLSVideo116/v4/59/6c/c5/596cc514-3a5b-fd4f-ac73-d538ed3df4aa/P652753837_Anull_video_gr250_sdr_960x960-.mp4',
    keyHsl: [28, 46, 44],
  },
  {
    id: 'tpab',
    title: 'Alright',
    artist: 'Kendrick Lamar',
    album: 'To Pimp a Butterfly',
    bpm: 110,
    durationMs: 219000,
    defaultPositionMs: 64000,
    provider: 'YouTube Music',
    artworkUrl: '/mockups/art/tpab.jpg',
    keyHsl: [220, 18, 38],
  },
];

const activeTrackId = ref<string>('mbdtf');
const activeArtworkUrl = ref<string>(MINT_TRACKS[0]!.artworkUrl);
const activeKeyHsl = ref<[number, number, number]>(MINT_TRACKS[0]!.keyHsl);
const activeMotionStyle = ref<WebGLMotionStyle>('mint');

const prefersReducedMotion =
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const isPlaying = ref<boolean>(!prefersReducedMotion);
const positionMs = ref<number>(MINT_TRACKS[0]!.defaultPositionMs);
const isScrubbing = ref<boolean>(false);

const activeTrack = computed<MintTrack>(
  () => MINT_TRACKS.find((t) => t.id === activeTrackId.value) ?? MINT_TRACKS[0]!,
);
const activeBpm = computed<number>(() => activeTrack.value.bpm);

let clockSubscribers = 0;
let clockRafId = 0;
let clockLastFrame = 0;

function advanceToNextTrack(): void {
  const idx = Math.max(0, MINT_TRACKS.findIndex((t) => t.id === activeTrackId.value));
  const next = MINT_TRACKS[(idx + 1) % MINT_TRACKS.length]!;
  activeTrackId.value = next.id;
  activeArtworkUrl.value = next.artworkUrl;
  activeKeyHsl.value = next.keyHsl;
  positionMs.value = next.defaultPositionMs;
}

function clockTick(now: number): void {
  if (
    clockLastFrame !== 0 &&
    isPlaying.value &&
    !isScrubbing.value &&
    (typeof document === 'undefined' || !document.hidden)
  ) {
    const dt = Math.min(80, now - clockLastFrame);
    const nextPos = positionMs.value + dt;
    if (nextPos >= activeTrack.value.durationMs) {
      advanceToNextTrack();
    } else {
      positionMs.value = nextPos;
    }
  }
  clockLastFrame = now;
  clockRafId = window.requestAnimationFrame(clockTick);
}

function acquirePlaybackClock(): void {
  clockSubscribers += 1;
  if (clockSubscribers === 1 && typeof window !== 'undefined' && clockRafId === 0) {
    clockLastFrame = 0;
    clockRafId = window.requestAnimationFrame(clockTick);
  }
}

function releasePlaybackClock(): void {
  clockSubscribers = Math.max(0, clockSubscribers - 1);
  if (clockSubscribers === 0 && typeof window !== 'undefined' && clockRafId !== 0) {
    window.cancelAnimationFrame(clockRafId);
    clockRafId = 0;
    clockLastFrame = 0;
  }
}

export function useAmbientArt() {
  function setActiveTrack(trackId: string, motionStyle?: WebGLMotionStyle): void {
    const track = MINT_TRACKS.find((t) => t.id === trackId) ?? MINT_TRACKS[0]!;
    const changed = track.id !== activeTrackId.value;
    activeTrackId.value = track.id;
    activeArtworkUrl.value = track.artworkUrl;
    activeKeyHsl.value = track.keyHsl;
    if (changed) {
      positionMs.value = track.defaultPositionMs;
    }
    if (motionStyle) {
      activeMotionStyle.value = motionStyle;
    }
  }

  function playTrack(trackId: string, startMs?: number): void {
    const track = MINT_TRACKS.find((t) => t.id === trackId) ?? MINT_TRACKS[0]!;
    activeTrackId.value = track.id;
    activeArtworkUrl.value = track.artworkUrl;
    activeKeyHsl.value = track.keyHsl;
    positionMs.value = startMs ?? track.defaultPositionMs;
    isPlaying.value = true;
  }

  function nextTrack(): void {
    const idx = Math.max(0, MINT_TRACKS.findIndex((t) => t.id === activeTrackId.value));
    const next = MINT_TRACKS[(idx + 1) % MINT_TRACKS.length]!;
    playTrack(next.id);
  }

  function prevTrack(): void {
    if (positionMs.value > 6000) {
      positionMs.value = 0;
      return;
    }
    const idx = Math.max(0, MINT_TRACKS.findIndex((t) => t.id === activeTrackId.value));
    const prev = MINT_TRACKS[(idx - 1 + MINT_TRACKS.length) % MINT_TRACKS.length]!;
    playTrack(prev.id);
  }

  function togglePlayPause(): void {
    isPlaying.value = !isPlaying.value;
  }

  function setPlaying(playing: boolean): void {
    isPlaying.value = playing;
  }

  function seekTo(ms: number): void {
    const dur = activeTrack.value.durationMs || 0;
    positionMs.value = Math.max(0, Math.min(dur, Math.round(ms)));
  }

  function setAmbientArtwork(
    artworkUrl: string,
    keyHsl: [number, number, number] = [355, 76, 48],
  ): void {
    const matched = MINT_TRACKS.find((t) => t.artworkUrl === artworkUrl);
    if (matched) {
      const changed = matched.id !== activeTrackId.value;
      activeTrackId.value = matched.id;
      if (changed) positionMs.value = matched.defaultPositionMs;
    }
    activeArtworkUrl.value = artworkUrl;
    activeKeyHsl.value = keyHsl;
  }

  function setMotionStyle(style: WebGLMotionStyle): void {
    activeMotionStyle.value = style;
  }

  return {
    activeTrackId,
    activeTrack,
    activeBpm,
    activeArtworkUrl,
    activeKeyHsl,
    activeMotionStyle,
    isPlaying,
    positionMs,
    isScrubbing,
    setActiveTrack,
    playTrack,
    nextTrack,
    prevTrack,
    togglePlayPause,
    setPlaying,
    seekTo,
    setAmbientArtwork,
    setMotionStyle,
    acquirePlaybackClock,
    releasePlaybackClock,
  };
}
