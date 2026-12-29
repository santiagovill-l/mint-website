<script setup lang="ts">
import { RELEASES as releases } from '@/config/changelog';

const PLATFORM_NAMES = { windows: 'Windows', macos: 'macOS', linux: 'Linux' } as const;
</script>

<template>
  <div class="mx-auto max-w-[1040px] px-5 py-20 sm:px-6 sm:py-24">
    <header class="max-w-[620px]">
      <p class="font-mono text-xs text-muted">Changelog</p>
      <h1 class="hero-text-shadow mt-3 text-4xl font-semibold tracking-[-0.035em] text-fg sm:text-5xl">
        Release notes.
      </h1>
      <p class="mt-4 text-base leading-relaxed text-muted sm:text-lg">
        Every update to Mint’s audio engine, interface layouts, and security architecture.
      </p>
    </header>

    <div class="mt-12 space-y-6">
      <article
        v-for="release in releases"
        :key="`${release.version} ${release.platforms?.join() ?? ''}`"
        class="clear-glass grid gap-6 rounded-[24px] p-6 sm:p-8 md:grid-cols-12 md:gap-10"
      >
        <div class="md:col-span-3">
          <p class="font-mono text-lg font-semibold tabular-nums text-fg">
            v{{ release.version }}
          </p>
          <time
            :datetime="release.date"
            class="mt-1 block font-mono text-xs tabular-nums text-subtle"
          >
            {{ release.date }}
          </time>
          <p v-if="release.platforms" class="mt-1 text-xs text-subtle">
            {{ release.platforms.map((platform) => PLATFORM_NAMES[platform]).join(', ') }}
          </p>
        </div>

        <div class="space-y-8 md:col-span-9">
          <p class="text-base leading-relaxed text-fg">
            {{ release.summary }}
          </p>

          <div
            v-for="section in release.changes"
            :key="section.group"
            class="space-y-3"
          >
            <h2 class="font-mono text-xs font-medium tracking-wide text-muted uppercase">
              {{ section.group }}
            </h2>
            <ul class="space-y-2.5 text-sm leading-relaxed text-muted">
              <li
                v-for="item in section.items"
                :key="item"
                class="flex items-start gap-3"
              >
                <span class="mt-2 h-1 w-1 shrink-0 rounded-full bg-subtle" aria-hidden="true" />
                <span>{{ item }}</span>
              </li>
            </ul>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>
