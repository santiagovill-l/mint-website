import { ref, watch, type Ref } from 'vue';

/**
 * Real synced lyrics, resolved at runtime from LRCLIB — the same open lyrics
 * source Mint's `LyricResolver` chain falls back to. Nothing is bundled with
 * the website: the transcript is requested by the visitor's browser.
 */
export interface TimedLyric {
  startMs: number;
  /** Empty text marks an instrumental gap in the LRC file. */
  text: string;
}

export type SyncedLyricsStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface LyricsTrackRef {
  title: string;
  artist: string;
  album: string;
  durationMs: number;
}

const cache = new Map<string, Promise<TimedLyric[] | null>>();

export function parseLrc(lrc: string): TimedLyric[] {
  const out: TimedLyric[] = [];
  for (const raw of lrc.split(/\r?\n/)) {
    const stamps = [...raw.matchAll(/\[(\d{1,2}):(\d{1,2}(?:\.\d{1,3})?)\]/g)];
    if (stamps.length === 0) continue;
    const text = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of stamps) {
      const startMs = Math.round((Number(m[1]) * 60 + Number(m[2])) * 1000);
      if (Number.isFinite(startMs)) out.push({ startMs, text });
    }
  }
  return out.sort((a, b) => a.startMs - b.startMs);
}

async function request(track: LyricsTrackRef): Promise<TimedLyric[] | null> {
  const artist = track.artist.split(',')[0]!.trim();
  const getParams = new URLSearchParams({
    track_name: track.title,
    artist_name: artist,
    album_name: track.album,
    duration: String(Math.round(track.durationMs / 1000)),
  });

  try {
    const res = await fetch(`https://lrclib.net/api/get?${getParams.toString()}`);
    if (res.ok) {
      const data = (await res.json()) as { syncedLyrics?: string | null };
      if (data?.syncedLyrics) return parseLrc(data.syncedLyrics);
    }
  } catch {
    // Fall through to the search endpoint.
  }

  try {
    const searchParams = new URLSearchParams({ track_name: track.title, artist_name: artist });
    const res = await fetch(`https://lrclib.net/api/search?${searchParams.toString()}`);
    if (res.ok) {
      const list = (await res.json()) as Array<{ syncedLyrics?: string | null }>;
      const hit = Array.isArray(list) ? list.find((x) => !!x?.syncedLyrics) : undefined;
      if (hit?.syncedLyrics) return parseLrc(hit.syncedLyrics);
    }
  } catch {
    // Network unavailable.
  }

  return null;
}

export function fetchSyncedLyrics(track: LyricsTrackRef): Promise<TimedLyric[] | null> {
  const key = `${track.artist}|${track.title}`.toLowerCase();
  let pending = cache.get(key);
  if (!pending) {
    pending = request(track).then((result) => {
      if (!result) cache.delete(key);
      return result;
    });
    cache.set(key, pending);
  }
  return pending;
}

export function useSyncedLyrics(track: Ref<LyricsTrackRef>) {
  const lines = ref<TimedLyric[]>([]);
  const status = ref<SyncedLyricsStatus>('idle');
  let token = 0;

  watch(
    () => `${track.value.artist}|${track.value.title}`,
    async () => {
      const mine = ++token;
      status.value = 'loading';
      lines.value = [];
      const result = await fetchSyncedLyrics(track.value);
      if (mine !== token) return;
      if (result && result.some((l) => l.text)) {
        lines.value = result;
        status.value = 'ready';
      } else {
        status.value = 'error';
      }
    },
    { immediate: true },
  );

  return { lines, status };
}
