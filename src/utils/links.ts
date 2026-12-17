/**
 * Music services' share links, read as the getmint.studio/open link for the
 * same item. The app reads the same links in its search box
 * (Mint's web/src/utils/shareLinks.ts, `serviceLinkTarget`); keep the two in
 * step.
 */

export type OpenKind = 'song' | 'album' | 'artist' | 'provider-playlist';

/** A provider id that can go in a link as it is. */
const PLAIN_ID = /^[A-Za-z0-9._-]{1,128}$/;

function kindOf(word: string | undefined): OpenKind | null {
  switch (word) {
    case 'track': case 'song': return 'song';
    case 'album': return 'album';
    case 'artist': return 'artist';
    case 'playlist': return 'provider-playlist';
    default: return null;
  }
}

/** The `/open/…` path for one item, or null for an id that is not plain. */
function openPath(kind: OpenKind, provider: string, id: string): string | null {
  if (!PLAIN_ID.test(id)) return null;
  // Mint opens an artist by name; the service id stands in until it loads.
  return kind === 'artist' ? `/open/artist/${provider}/${id}?id=${id}` : `/open/${kind}/${provider}/${id}`;
}

function fromSpotifyUri(text: string): string | null {
  const match = /^spotify:(track|album|artist|playlist):([A-Za-z0-9]+)$/.exec(text);
  return match ? openPath(kindOf(match[1])!, 'spotify', match[2]) : null;
}

/**
 * The getmint.studio path for a Spotify, Apple Music, YouTube Music or TIDAL
 * link, or null when the text is not one of those.
 */
export function serviceLinkToOpenPath(text: string | null | undefined): string | null {
  const value = (text ?? '').trim();
  if (!value || /\s/.test(value)) return null;
  const uri = fromSpotifyUri(value);
  if (uri) return uri;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }
  if (url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const parts = url.pathname.split('/').filter(Boolean);

  if (host === 'open.spotify.com' || host === 'play.spotify.com') {
    const at = parts[0]?.startsWith('intl-') ? 1 : 0;
    const kind = kindOf(parts[at]);
    return kind && parts[at + 1] ? openPath(kind, 'spotify', parts[at + 1]) : null;
  }
  if (host === 'music.apple.com' || host === 'itunes.apple.com') {
    const at = parts.findIndex((part) => kindOf(part) !== null);
    if (at < 0) return null;
    const kind = kindOf(parts[at])!;
    const song = url.searchParams.get('i');
    if (kind === 'album' && song) return openPath('song', 'applemusic', song);
    return at < parts.length - 1 ? openPath(kind, 'applemusic', parts.at(-1)!) : null;
  }
  if (host === 'music.youtube.com' || host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') {
    if (host === 'youtu.be') return parts[0] ? openPath('song', 'ytmusic', parts[0]) : null;
    const video = url.searchParams.get('v');
    if (parts[0] === 'watch' && video) return openPath('song', 'ytmusic', video);
    const list = url.searchParams.get('list');
    if (parts[0] === 'playlist' && list) return openPath('provider-playlist', 'ytmusic', list);
    if (parts[0] === 'browse' && parts[1]?.startsWith('MPRE')) return openPath('album', 'ytmusic', parts[1]);
    if (parts[0] === 'channel' && parts[1]) return openPath('artist', 'ytmusic', parts[1]);
    return null;
  }
  if (host === 'tidal.com' || host === 'listen.tidal.com') {
    const at = parts[0] === 'browse' ? 1 : 0;
    const kind = kindOf(parts[at]);
    return kind && parts[at + 1] ? openPath(kind, 'tidal', parts[at + 1]) : null;
  }
  return null;
}

/** A getmint.studio/open link pasted back in, as its path. */
export function mintLinkToOpenPath(text: string | null | undefined): string | null {
  const value = (text ?? '').trim();
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`);
    if (url.protocol === 'mint:') return `/open/${url.hostname}${url.pathname}${url.search}`;
    if (/^(www\.)?getmint\.studio$/i.test(url.hostname) && url.pathname.startsWith('/open/')) {
      return `${url.pathname}${url.search}`;
    }
  } catch {
    // Not a link.
  }
  return null;
}
