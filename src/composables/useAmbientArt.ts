import { computed, ref } from 'vue';

export type WebGLMotionStyle = 'mint' | 'aurora' | 'orbit' | 'pulse' | 'prism';

export interface MintTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationMs: number;
  defaultPositionMs: number;
  provider: string;
  artworkUrl: string;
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
    durationMs: 352000,
    defaultPositionMs: 102000,
    provider: 'Apple Music',
    artworkUrl: '/mockups/art/mbdtf.jpg',
    keyHsl: [355, 76, 48],
  },
  {
    id: 'starboy',
    title: 'Starboy',
    artist: 'The Weeknd, Daft Punk',
    album: 'Starboy',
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
    durationMs: 216000,
    defaultPositionMs: 84000,
    provider: 'Local FLAC',
    artworkUrl: '/mockups/art/currents.jpg',
    keyHsl: [275, 48, 42],
  },
  {
    id: 'blonde',
    title: 'Nights',
    artist: 'Frank Ocean',
    album: 'Blonde',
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
    durationMs: 337000,
    defaultPositionMs: 112000,
    provider: 'SoundCloud',
    artworkUrl: '/mockups/art/ram.jpg',
    keyHsl: [28, 46, 44],
  },
  {
    id: 'tpab',
    title: 'Alright',
    artist: 'Kendrick Lamar',
    album: 'To Pimp a Butterfly',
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

const activeTrack = computed<MintTrack>(
  () => MINT_TRACKS.find((t) => t.id === activeTrackId.value) ?? MINT_TRACKS[0]!,
);

export function useAmbientArt() {
  function setActiveTrack(trackId: string, motionStyle?: WebGLMotionStyle): void {
    const track = MINT_TRACKS.find((t) => t.id === trackId) ?? MINT_TRACKS[0]!;
    activeTrackId.value = track.id;
    activeArtworkUrl.value = track.artworkUrl;
    activeKeyHsl.value = track.keyHsl;
    if (motionStyle) {
      activeMotionStyle.value = motionStyle;
    }
  }

  function setAmbientArtwork(
    artworkUrl: string,
    keyHsl: [number, number, number] = [355, 76, 48],
  ): void {
    const matched = MINT_TRACKS.find((t) => t.artworkUrl === artworkUrl);
    if (matched) activeTrackId.value = matched.id;
    activeArtworkUrl.value = artworkUrl;
    activeKeyHsl.value = keyHsl;
  }

  function setMotionStyle(style: WebGLMotionStyle): void {
    activeMotionStyle.value = style;
  }

  return {
    activeTrackId,
    activeTrack,
    activeArtworkUrl,
    activeKeyHsl,
    activeMotionStyle,
    setActiveTrack,
    setAmbientArtwork,
    setMotionStyle,
  };
}
