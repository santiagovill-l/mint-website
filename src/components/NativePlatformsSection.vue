<script setup lang="ts">
import { computed, ref, type Component } from 'vue';
import {
  PhAppleLogo,
  PhSoundcloudLogo,
  PhSpotifyLogo,
  PhTidalLogo,
  PhVinylRecord,
  PhYoutubeLogo,
} from '@phosphor-icons/vue';
import FolderFloat, { type FolderFloatItem } from '@/components/FolderFloat.vue';

interface PlatformSpotlight {
  id: string;
  name: string;
  tagline: string;
  description: string;
  highlights: string[];
  accentColor: string;
  icon: Component;
}

const platforms: PlatformSpotlight[] = [
  {
    id: 'local',
    name: 'Local Library',
    tagline: 'Your collection, untouched',
    description:
      'Play FLAC, ALAC, WAV, and DSD straight from disk with bit-perfect fidelity and zero internet required.',
    highlights: ['Bit-perfect audio', '100% offline', 'Instant library scan'],
    accentColor: '#fa233b',
    icon: PhVinylRecord,
  },
  {
    id: 'spotify',
    name: 'Spotify',
    tagline: 'Direct from Spotify',
    description:
      'Stream your playlists, Liked Songs, and full catalog natively—never secretly swapped for a YouTube upload.',
    highlights: ['Official audio', 'Synced playlists', 'Zero YT swaps'],
    accentColor: '#1db954',
    icon: PhSpotifyLogo,
  },
  {
    id: 'applemusic',
    name: 'Apple Music',
    tagline: 'Pure catalog & lyrics',
    description:
      'Listen directly through Apple Music with your library, mixes, and real-time syllable-synced karaoke lyrics.',
    highlights: ['Native playback', 'Syllable lyrics', 'Full library sync'],
    accentColor: '#fc3c44',
    icon: PhAppleLogo,
  },
  {
    id: 'tidal',
    name: 'TIDAL',
    tagline: 'Catalog & collection (Preview)',
    description:
      'Connect your TIDAL account via official OAuth to import your collection and playlists and play directly inside Mint.',
    highlights: ['Official API v2', 'Collection & playlists', 'Experimental'],
    accentColor: '#33ffee',
    icon: PhTidalLogo,
  },
  {
    id: 'ytmusic',
    name: 'YouTube Music',
    tagline: 'Only when you choose it',
    description:
      'Keep your YouTube Music mixes, live sessions, and rare uploads right alongside every other service in one queue.',
    highlights: ['Direct playback', 'Live sets & mixes', 'Unified queue'],
    accentColor: '#ff3b30',
    icon: PhYoutubeLogo,
  },
  {
    id: 'soundcloud',
    name: 'SoundCloud',
    tagline: 'Independent & direct',
    description:
      'Queue SoundCloud exclusives, remixes, and underground DJ sets seamlessly next to your studio albums.',
    highlights: ['Direct streams', 'Remixes & sets', 'One shared queue'],
    accentColor: '#ff7700',
    icon: PhSoundcloudLogo,
  },
];

const platformById = Object.fromEntries(platforms.map((p) => [p.id, p])) as Record<
  string,
  PlatformSpotlight
>;

const folderItems: FolderFloatItem[] = platforms.map((p) => ({
  id: p.id,
  label: p.name,
  accentColor: p.accentColor,
}));

const selectedId = ref<string>('spotify');
const activePlatform = computed(
  () => platformById[selectedId.value] ?? platforms[0]!,
);

function onSelectPlatform(item: FolderFloatItem): void {
  selectedId.value = item.id;
}
</script>

<template>
  <div>
    <div class="max-w-[580px]">
      <p class="font-mono text-xs text-accent-text">Native Playback</p>
      <h2 class="hero-text-shadow mt-2 text-3xl font-semibold tracking-[-0.03em] text-fg sm:text-4xl">
        Every platform. Zero shortcuts.
      </h2>
      <p class="mt-2.5 text-sm leading-relaxed text-muted sm:text-base">
        Every song plays straight from its own service, in one queue.
      </p>
    </div>

    <div class="mt-8 grid gap-6 lg:grid-cols-12 lg:items-center">
      <!-- Smoked-Glass Folder Float (opens on hover to reveal the 6 platforms) -->
      <div
        class="relative flex h-[348px] items-end justify-center px-4 pb-10 pt-36 lg:col-span-6"
      >
        <FolderFloat
          :items="folderItems"
          :selected-id="selectedId"
          label="One Queue"
          sublabel="6 native apps"
          trigger="hover"
          :default-open="false"
          :close-on-select="false"
          @select="onSelectPlatform"
        >
          <template #item="{ item }">
            <component
              :is="platformById[item.id]?.icon"
              :size="16"
              weight="fill"
              class="shrink-0"
              :style="{ color: platformById[item.id]?.accentColor }"
            />
            <span>{{ item.label }}</span>
          </template>
        </FolderFloat>
      </div>

      <!-- Inspired, Human-First Platform Spotlight Card (fixed height so switching never shifts layout) -->
      <div class="clear-glass flex h-[348px] flex-col justify-between rounded-[26px] p-7 sm:p-9 lg:col-span-6">
        <Transition name="provider-fade" mode="out-in">
          <div :key="activePlatform.id">
            <div class="flex items-start justify-between gap-4">
              <div class="flex items-center gap-4">
                <div
                  class="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-[#121318]/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_10px_24px_rgba(0,0,0,0.34)]"
                >
                  <component
                    :is="activePlatform.icon"
                    :size="26"
                    weight="fill"
                    :style="{ color: activePlatform.accentColor }"
                  />
                </div>
                <div>
                  <h3 class="text-2xl font-semibold tracking-[-0.025em] text-fg">
                    {{ activePlatform.name }}
                  </h3>
                  <p class="text-xs font-medium text-muted">
                    {{ activePlatform.tagline }}
                  </p>
                </div>
              </div>

              <span class="hidden items-center gap-1.5 rounded-full bg-[#121318]/75 px-3 py-1 font-mono text-[10.5px] text-fg/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] sm:inline-flex">
                <span
                  class="h-1.5 w-1.5 rounded-full"
                  :style="{ backgroundColor: activePlatform.accentColor }"
                />
                <span>Native</span>
              </span>
            </div>

            <p class="mt-5 min-h-[78px] text-[15px] leading-relaxed text-fg/90">
              {{ activePlatform.description }}
            </p>

            <div class="mt-4 flex min-h-[34px] flex-wrap items-center gap-2">
              <span
                v-for="tag in activePlatform.highlights"
                :key="tag"
                class="clear-glass-inner rounded-full px-3.5 py-1.5 text-xs font-medium text-fg/85"
              >
                {{ tag }}
              </span>
            </div>
          </div>
        </Transition>

        <!-- Minimal App Icon Dock -->
        <div class="clear-divider mt-auto flex items-center gap-2 border-t pt-5">
          <button
            v-for="p in platforms"
            :key="p.id"
            type="button"
            class="inline-flex h-10 w-10 items-center justify-center rounded-full transition-all"
            :class="
              selectedId === p.id
                ? 'bg-btn-primary-bg shadow-[0_8px_22px_rgba(0,0,0,0.35)]'
                : 'bg-[#121318]/70 text-white/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] hover:bg-[#121318]/90 hover:text-white'
            "
            :aria-label="p.name"
            :title="p.name"
            @click="selectedId = p.id"
          >
            <component
              :is="p.icon"
              :size="18"
              weight="fill"
              :style="{ color: selectedId === p.id ? p.accentColor : undefined }"
            />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.provider-fade-enter-active,
.provider-fade-leave-active {
  transition:
    opacity 180ms cubic-bezier(0.32, 0.72, 0, 1),
    transform 220ms cubic-bezier(0.32, 0.72, 0, 1);
}

.provider-fade-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.provider-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
