<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { PhArrowSquareOut, PhCheck, PhCopy, PhDisc, PhMagnifyingGlass, PhMicrophoneStage, PhMusicNote, PhPlaylist } from '@phosphor-icons/vue';
import { mintLinkToOpenPath, serviceLinkToOpenPath } from '@/utils/links';
import { isSharedPlaylistId, readMintPlaylist, readSharedPlaylist, type SharedPlaylist } from '@/utils/sharedPlaylist';

/**
 * Where a link shared from Mint lands: getmint.studio/open/<kind>/<provider>/<id>.
 *
 * Chat apps only make https links clickable, so Mint shares this page and the
 * page hands the same path to the app as mint://<kind>/<provider>/<id>. When
 * Mint is not installed nothing happens; the page offers the download and,
 * when it can, the same item on the service it came from.
 *
 * The app builds these links in web/src/utils/shareLinks.ts and accepts them in
 * desktop-tauri/src/protocol.rs; the rules below match those.
 *
 * A music service's own link works too: getmint.studio/open?url=<link>, the
 * link after /open/, or pasted into the box this page shows. It becomes the
 * Mint link for the same item (utils/links.ts).
 */
type Kind = 'song' | 'album' | 'artist' | 'provider-playlist' | 'shared-playlist' | 'mint-playlist' | 'search';

const KINDS: Record<Kind, { label: string; segments: number }> = {
  song: { label: 'Song', segments: 2 },
  album: { label: 'Album', segments: 2 },
  artist: { label: 'Artist', segments: 2 },
  'provider-playlist': { label: 'Playlist', segments: 2 },
  // A Mint playlist someone shared: its link id (utils/sharedPlaylist.ts).
  'shared-playlist': { label: 'Mint playlist', segments: 1 },
  // A public or link playlist in someone's Mint account: its id there.
  'mint-playlist': { label: 'Mint playlist', segments: 1 },
  search: { label: 'Search', segments: 0 },
};

const PROVIDERS: Record<string, string> = {
  spotify: 'Spotify',
  applemusic: 'Apple Music',
  ytmusic: 'YouTube Music',
  youtubeMusic: 'YouTube Music',
  tidal: 'TIDAL',
  soundcloud: 'SoundCloud',
};

/** What mint:// lets through a path segment. */
const SAFE_SEGMENT = /^[A-Za-z0-9\-_.%~:]+$/;
/** Provider ids that are safe to put in a service's URL as they are. */
const PLAIN_ID = /^[A-Za-z0-9._:-]{1,128}$/;


const route = useRoute();
const router = useRouter();

function decode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** The link as it arrived, still percent-encoded, so mint:// gets it unchanged. */
const raw = ref<{ path: string; search: string } | null>(null);

const parsed = computed(() => {
  if (!raw.value) return null;
  const parts = raw.value.path.replace(/^\/open\/?/, '').replace(/\/+$/, '').split('/');
  const kind = parts[0] as Kind;
  const rest = parts.slice(1);
  const spec = KINDS[kind];
  if (!spec || rest.length !== spec.segments) return null;
  if (rest.some((part) => !SAFE_SEGMENT.test(part) || part === '.' || part === '..')) return null;
  const query = new URLSearchParams(raw.value.search);
  if (kind === 'search' && !query.get('q')?.trim()) return null;
  return {
    kind,
    provider: rest[0] ? decode(rest[0]) : '',
    id: rest[1] ? decode(rest[1]) : '',
    query,
    appLink: `mint://${parts.join('/')}${raw.value.search}`,
  };
});

const kindLabel = computed(() => (parsed.value ? KINDS[parsed.value.kind].label : ''));

const title = computed(() => {
  const link = parsed.value;
  if (!link) return '';
  // From a service link the artist's name is not known yet, only its id.
  if (link.kind === 'artist') return link.id === link.query.get('id') ? '' : link.id;
  if (link.kind === 'search') return link.query.get('q') ?? '';
  if (isMintList(link.kind)) return shared.value?.name ?? '';
  return link.query.get('t') ?? '';
});

/* ---- A shared Mint playlist: its copy is read and listed here. ---------- */

/** Both kinds of Mint playlist link are read and listed on this page. */
function isMintList(kind: Kind | undefined): kind is 'shared-playlist' | 'mint-playlist' {
  return kind === 'shared-playlist' || kind === 'mint-playlist';
}

/** The id of a Mint playlist link (its one segment), with which reader to use. */
const sharedId = computed(() => (parsed.value && isMintList(parsed.value.kind) ? `${parsed.value.kind}:${parsed.value.provider}` : null));
const shared = ref<SharedPlaylist | null>(null);
const sharedState = ref<'idle' | 'loading' | 'ready' | 'gone' | 'failed'>('idle');

async function loadShared(key: string | null): Promise<void> {
  shared.value = null;
  if (!key) {
    sharedState.value = 'idle';
    return;
  }
  const [kind, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  if (!isSharedPlaylistId(id)) {
    sharedState.value = 'gone';
    return;
  }
  sharedState.value = 'loading';
  try {
    const found = kind === 'mint-playlist' ? await readMintPlaylist(id) : await readSharedPlaylist(id);
    if (sharedId.value !== key) return;
    shared.value = found;
    sharedState.value = found ? 'ready' : 'gone';
  } catch {
    if (sharedId.value === key) sharedState.value = 'failed';
  }
}

watch(sharedId, (id) => void loadShared(id), { immediate: true });

function duration(ms: number | null): string {
  if (!ms) return '';
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

const subtitle = computed(() => {
  if (!isMintList(parsed.value?.kind)) return parsed.value?.query.get('a') ?? '';
  const list = shared.value;
  if (!list) return '';
  const count = `${list.tracks.length} ${list.tracks.length === 1 ? 'song' : 'songs'}`;
  const from = list.sourceProvider ? PROVIDERS[list.sourceProvider] : null;
  const parts = [list.owner ? `By @${list.owner}` : null, count, from ? `From ${from}` : null];
  return parts.filter(Boolean).join(' · ');
});
const providerName = computed(() => (parsed.value ? PROVIDERS[parsed.value.provider] ?? null : null));

const icon = computed(() => {
  switch (parsed.value?.kind) {
    case 'album': return PhDisc;
    case 'artist': return PhMicrophoneStage;
    case 'provider-playlist':
    case 'shared-playlist':
    case 'mint-playlist': return PhPlaylist;
    case 'search': return PhMagnifyingGlass;
    default: return PhMusicNote;
  }
});

/** The same item on its own service, for someone without Mint. */
const serviceUrl = computed<string | null>(() => {
  const link = parsed.value;
  if (!link || link.kind === 'search' || isMintList(link.kind)) return null;
  // An artist is addressed by name in Mint; its service id rides in `id`.
  const id = link.kind === 'artist' ? link.query.get('id') ?? '' : link.id;
  if (!PLAIN_ID.test(id)) return null;
  const kind = link.kind;
  switch (link.provider) {
    case 'spotify': {
      const type = { song: 'track', album: 'album', artist: 'artist', 'provider-playlist': 'playlist' }[kind];
      return `https://open.spotify.com/${type}/${id}`;
    }
    case 'applemusic': {
      const type = { song: 'song', album: 'album', artist: 'artist', 'provider-playlist': 'playlist' }[kind];
      return `https://music.apple.com/us/${type}/${id}`;
    }
    case 'tidal': {
      const type = { song: 'track', album: 'album', artist: 'artist', 'provider-playlist': 'playlist' }[kind];
      return `https://tidal.com/browse/${type}/${id}`;
    }
    case 'ytmusic':
    case 'youtubeMusic':
      if (kind === 'song') return `https://music.youtube.com/watch?v=${id}`;
      if (kind === 'artist') return `https://music.youtube.com/channel/${id}`;
      if (kind === 'provider-playlist') return `https://music.youtube.com/playlist?list=${id.replace(/^VL/, '')}`;
      return `https://music.youtube.com/browse/${id}`;
    default:
      return null;
  }
});

const tried = ref(false);

function openMint(): void {
  if (!parsed.value) return;
  tried.value = true;
  window.location.href = parsed.value.appLink;
}

/** A service link given to the page: /open?url=<link>, or the link after /open/. */
function givenServiceLink(): string | null {
  const { pathname, search } = window.location;
  const param = new URLSearchParams(search).get('url');
  if (param && /^\/open\/?$/.test(pathname)) return param;
  const after = /^\/open\/(https?:\/.*)$/i.exec(pathname)?.[1];
  // A proxy may fold the `//` after the scheme into one slash.
  return after ? `${after.replace(/^(https?:)\/+/i, '$1//')}${search}` : null;
}

const pasted = ref('');
const pastedPath = computed(() => serviceLinkToOpenPath(pasted.value) ?? mintLinkToOpenPath(pasted.value));
const pastedInvalid = computed(() => pasted.value.trim() !== '' && !pastedPath.value);

function openPasted(): void {
  const path = pastedPath.value;
  if (!path) return;
  pasted.value = '';
  void router.push(path);
}

const copied = ref(false);
async function copyLink(): Promise<void> {
  if (!raw.value) return;
  try {
    await navigator.clipboard.writeText(`${window.location.origin}${raw.value.path}${raw.value.search}`);
    copied.value = true;
    setTimeout(() => { copied.value = false; }, 1600);
  } catch {
    copied.value = false;
  }
}

/** Nothing to open yet: the page only offers the box. */
const empty = computed(() => raw.value !== null && /^\/open\/?$/.test(raw.value.path));

/**
 * Reads the address: a service link becomes the Mint link for the same item,
 * and a Mint link is offered to the app once (the browser asks first).
 */
function load(): void {
  const service = givenServiceLink();
  const converted = service ? serviceLinkToOpenPath(service) : null;
  if (converted) {
    void router.replace(converted);
    return;
  }
  raw.value = { path: window.location.pathname, search: window.location.search };
  tried.value = false;
  copied.value = false;
  if (!empty.value) openMint();
}

onMounted(load);
watch(() => route.fullPath, load);

</script>

<template>
  <div class="mx-auto flex min-h-[70vh] max-w-[560px] flex-col justify-center px-5 py-20 sm:px-6">
    <div v-if="raw" class="clear-glass rounded-[24px] px-6 py-8 text-center sm:px-10 sm:py-10">
      <template v-if="parsed">
        <img
          v-if="shared?.artworkUrl"
          :src="shared.artworkUrl"
          alt=""
          class="mx-auto size-36 rounded-xl object-cover shadow-lg"
          referrerpolicy="no-referrer"
        />
        <component :is="icon" v-else :size="32" class="mx-auto text-fg" aria-hidden="true" />
        <p class="mt-4 text-xs font-semibold uppercase tracking-[0.08em] text-subtle">
          {{ kindLabel }}<template v-if="providerName"> · {{ providerName }}</template>
        </p>
        <h1 class="mt-2 break-words text-2xl font-semibold tracking-[-0.03em] text-fg sm:text-3xl">
          {{ title || 'Shared from Mint' }}
        </h1>
        <p v-if="subtitle" class="mt-2 text-base text-muted">{{ subtitle }}</p>
        <p v-if="shared?.description" class="mt-2 text-sm text-subtle">{{ shared.description }}</p>
        <p v-if="sharedState === 'loading'" class="mt-2 text-sm text-subtle" role="status">Loading the playlist…</p>
        <p v-else-if="sharedState === 'gone'" class="mt-2 text-sm text-muted" role="status">
          This playlist is private or isn't shared anymore, or the link is wrong.
        </p>
        <p v-else-if="sharedState === 'failed'" class="mt-2 text-sm text-muted" role="status">
          The playlist couldn't be loaded. Check your connection and reload the page.
        </p>

        <div v-if="sharedState !== 'gone'" class="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            class="rounded-full bg-btn-primary-bg px-6 py-2.5 text-sm font-semibold text-btn-primary-fg transition-colors hover:bg-btn-primary-hover"
            @click="openMint"
          >
            Open in Mint
          </button>
          <RouterLink
            to="/download"
            class="rounded-full border border-border px-6 py-2.5 text-sm font-semibold text-fg transition-colors hover:border-border-strong"
          >
            Get Mint
          </RouterLink>
        </div>

        <div v-if="sharedState !== 'gone'" class="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-fg"
            @click="copyLink"
          >
            <component :is="copied ? PhCheck : PhCopy" :size="14" aria-hidden="true" />
            {{ copied ? 'Link copied' : 'Copy Mint link' }}
          </button>
        <a
          v-if="serviceUrl && providerName"
          :href="serviceUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-fg"
        >
          Open in {{ providerName }}
          <PhArrowSquareOut :size="14" aria-hidden="true" />
        </a>
        </div>

        <p v-if="tried && sharedState !== 'gone'" class="mt-6 text-xs leading-relaxed text-subtle">
          Nothing happened? Install Mint, then open this link again.
        </p>

        <ol v-if="shared?.tracks.length" class="mt-8 border-t border-border pt-4 text-left">
          <li
            v-for="(track, index) in shared.tracks"
            :key="index"
            class="flex items-center gap-3 rounded-lg px-2 py-1.5"
          >
            <span class="w-6 shrink-0 text-right text-xs tabular-nums text-subtle">{{ index + 1 }}</span>
            <img
              v-if="track.artworkUrl"
              :src="track.artworkUrl"
              alt=""
              loading="lazy"
              referrerpolicy="no-referrer"
              class="size-9 shrink-0 rounded-md object-cover"
            />
            <span v-else class="grid size-9 shrink-0 place-items-center rounded-md bg-border text-subtle">
              <PhMusicNote :size="14" aria-hidden="true" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-medium text-fg">{{ track.title }}</span>
              <span v-if="track.artist" class="block truncate text-xs text-muted">{{ track.artist }}</span>
            </span>
            <span class="shrink-0 text-xs tabular-nums text-subtle">{{ duration(track.durationMs) }}</span>
          </li>
        </ol>
      </template>

      <template v-else>
        <PhMusicNote :size="32" class="mx-auto text-fg" aria-hidden="true" />
        <h1 v-if="empty" class="mt-4 text-2xl font-semibold tracking-[-0.03em] text-fg">Open a song in Mint</h1>
        <h1 v-else class="mt-4 text-2xl font-semibold tracking-[-0.03em] text-fg">This link isn't valid</h1>
        <p class="mt-3 text-sm text-muted">
          Paste a Spotify, Apple Music, YouTube Music or TIDAL link to get the Mint link for the same song,
          album, artist or playlist.
        </p>

        <form class="mt-6 flex flex-col gap-3 sm:flex-row" @submit.prevent="openPasted">
          <input
            v-model="pasted"
            type="text"
            inputmode="url"
            autocomplete="off"
            spellcheck="false"
            placeholder="https://open.spotify.com/track/…"
            aria-label="Music link"
            class="min-w-0 flex-1 rounded-full border border-border bg-transparent px-5 py-2.5 text-sm text-fg outline-none transition-colors placeholder:text-subtle focus:border-border-strong"
          />
          <button
            type="submit"
            :disabled="!pastedPath"
            class="rounded-full bg-btn-primary-bg px-6 py-2.5 text-sm font-semibold text-btn-primary-fg transition-colors hover:bg-btn-primary-hover disabled:cursor-default disabled:opacity-45"
          >
            Open in Mint
          </button>
        </form>
        <p v-if="pastedInvalid" class="mt-3 text-xs text-subtle" role="status">
          That isn't a song, album, artist or playlist link Mint can open.
        </p>

        <RouterLink to="/" class="mt-8 inline-block text-sm font-semibold text-fg underline underline-offset-4">
          Go to getmint.studio
        </RouterLink>
      </template>
    </div>
  </div>
</template>
