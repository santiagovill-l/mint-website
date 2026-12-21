/**
 * A Mint playlist someone shared: getmint.studio/open/shared-playlist/<id>.
 *
 * The app publishes a copy of the playlist to Mint's Supabase project
 * (`public.shared_playlists`, read through `get_shared_playlist`); anyone with
 * the link reads it with the project's publishable key, no account needed.
 * The app's side is web/src/playlists/sharedPlaylists.ts; keep the checks in
 * step.
 */

const SUPABASE_URL = 'https://dvuuntyfkfvxdmfpjimk.supabase.co';
// Publishable: it only grants what the anonymous role may do.
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_ExK0L49NkrncK7n6BRCnhw_yztRq-h3';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface SharedTrack {
  title: string;
  artist: string | null;
  album: string | null;
  durationMs: number | null;
  artworkUrl: string | null;
}

export interface SharedPlaylist {
  name: string;
  /** For a Mint playlist: the service it was converted from, if any. */
  sourceProvider?: string | null;
  description: string | null;
  owner: string | null;
  artworkUrl: string | null;
  tracks: SharedTrack[];
}

export function isSharedPlaylistId(value: string): boolean {
  return UUID.test(value);
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const clean = value.replace(/\s+/g, ' ').trim();
  return clean ? clean.slice(0, max) : null;
}

/** Only public https images are shown. */
function image(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

async function rpc(name: string, id: string): Promise<Record<string, unknown> | null> {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_id: id }),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as Record<string, unknown> | null;
}

function tracksOf(raw: Record<string, unknown>): SharedTrack[] {
  return (Array.isArray(raw.items) ? raw.items : [])
    .map((value): SharedTrack | null => {
      if (!value || typeof value !== 'object') return null;
      const entry = value as Record<string, unknown>;
      const title = text(entry.title, 300);
      if (!title) return null;
      return {
        title,
        artist: text(entry.artist, 300),
        album: text(entry.album, 300),
        durationMs: typeof entry.durationMs === 'number' && entry.durationMs > 0 ? entry.durationMs : null,
        artworkUrl: image(entry.artworkUrl),
      };
    })
    .filter((track): track is SharedTrack => track !== null);
}

/** Reads the playlist; null when the link opens nothing (anymore). */
export async function readSharedPlaylist(id: string): Promise<SharedPlaylist | null> {
  if (!UUID.test(id)) return null;
  const raw = await rpc('get_shared_playlist', id);
  const name = raw ? text(raw.name, 200) : null;
  if (!raw || !name) return null;
  const tracks = tracksOf(raw);
  return {
    name,
    description: text(raw.description, 1000),
    owner: text(raw.owner, 64),
    artworkUrl: image(raw.artworkUrl) ?? tracks.find((track) => track.artworkUrl)?.artworkUrl ?? null,
    tracks,
  };
}

/* ---- A Mint playlist from someone's account ------------------------------
 * getmint.studio/open/mint-playlist/<id>: a playlist its owner made public or
 * shareable by link. Unlike a shared copy it is read live from the owner's
 * account (`get_public_playlist`), so it always shows the playlist as it is.
 * A private or deleted playlist reads as null. The app's side is
 * web/src/playlists/mintPlaylists.ts.
 */

const ARTWORK_BUCKET = 'playlist-artwork';
/** A cover path in the bucket: <owner uuid>/<name>.<ext>. */
const ARTWORK_PATH = /^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,200}$/i;

/** A short-lived link to the playlist's own cover; null when there is none. */
async function signedCover(path: string | null): Promise<string | null> {
  if (!path || !ARTWORK_PATH.test(path)) return null;
  try {
    const response = await fetch(`${SUPABASE_URL}/storage/v1/object/sign/${ARTWORK_BUCKET}/${path}`, {
      method: 'POST',
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresIn: 3600 }),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { signedURL?: string; signedUrl?: string };
    const relative = body.signedURL ?? body.signedUrl;
    return relative ? image(relative.startsWith('http') ? relative : `${SUPABASE_URL}/storage/v1${relative}`) : null;
  } catch {
    // Without its cover the playlist shows its first track's artwork.
    return null;
  }
}

/** Reads a public or link Mint playlist; null when it is private or gone. */
export async function readMintPlaylist(id: string): Promise<SharedPlaylist | null> {
  if (!UUID.test(id)) return null;
  const raw = await rpc('get_public_playlist', id);
  const name = raw ? text(raw.title, 200) : null;
  if (!raw || !name) return null;
  const tracks = tracksOf(raw);
  const cover = await signedCover(text(raw.artworkPath, 300));
  return {
    name,
    sourceProvider: text(raw.externalProvider, 32),
    description: text(raw.description, 1000),
    owner: text(raw.owner, 64),
    artworkUrl: cover ?? tracks.find((track) => track.artworkUrl)?.artworkUrl ?? null,
    tracks,
  };
}
