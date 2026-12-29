<script setup lang="ts">
import {
  PhDiscordLogo,
  PhGithubLogo,
  PhInstagramLogo,
  PhTiktokLogo,
} from '@phosphor-icons/vue';
import MintMark from './MintMark.vue';
import { SITE_CONFIG } from '@/config/site';
import { reducedMotion, setReducedMotion } from '@/utils/motionPreference';
import { trackOutboundLink } from '@/utils/posthog';

const socials = [
  { label: 'TikTok (@getmint.studio)', href: SITE_CONFIG.links.tiktok, icon: PhTiktokLogo },
  { label: 'Instagram (@getmint.studio)', href: SITE_CONFIG.links.instagram, icon: PhInstagramLogo },
  { label: 'Discord (getmint)', href: SITE_CONFIG.links.discord, icon: PhDiscordLogo },
  { label: 'GitHub (mint-releases)', href: SITE_CONFIG.links.githubRepo, icon: PhGithubLogo },
];
</script>

<!-- Floating clear-glass island suspended above the WebGL backdrop so it never touches the bottom -->
<template>
  <footer class="relative z-10 px-5 pb-12 pt-8 sm:px-6 sm:pb-16">
  <div class="clear-glass mx-auto max-w-[1040px] rounded-[28px] px-7 py-10 sm:px-10 sm:py-12">
    <div class="grid gap-10 sm:grid-cols-2 md:grid-cols-4">
      <div class="sm:col-span-2 md:col-span-1">
        <RouterLink
          to="/"
          class="inline-flex items-center gap-2 text-sm font-semibold tracking-[-0.02em] text-fg"
        >
          <MintMark :size="18" />
          <span>Mint</span>
        </RouterLink>
        <p class="mt-3 max-w-[220px] text-xs leading-relaxed text-muted">
          A quiet, high-fidelity desktop music player for Windows, macOS, and Linux.
        </p>
      </div>

      <div>
        <h2 class="text-xs font-semibold text-fg">Product</h2>
        <ul class="mt-3 space-y-2 text-xs text-muted">
          <li>
            <RouterLink to="/" class="transition-colors hover:text-fg">Overview</RouterLink>
          </li>
          <li>
            <RouterLink to="/features" class="transition-colors hover:text-fg">
              Features &amp; Audio
            </RouterLink>
          </li>
          <li>
            <RouterLink to="/download" class="transition-colors hover:text-fg">Download</RouterLink>
          </li>
          <li>
            <RouterLink to="/changelog" class="transition-colors hover:text-fg">Changelog</RouterLink>
          </li>
          <li>
            <a
              :href="SITE_CONFIG.links.stems"
              target="_blank"
              rel="noopener noreferrer"
              class="transition-colors hover:text-fg"
              @click="trackOutboundLink('stems', 'footer', SITE_CONFIG.links.stems)"
            >
              Stems
            </a>
          </li>
        </ul>
      </div>

      <div>
        <h2 class="text-xs font-semibold text-fg">Resources</h2>
        <ul class="mt-3 space-y-2 text-xs text-muted">
          <li>
            <RouterLink to="/support" class="transition-colors hover:text-fg">
              Support &amp; FAQ
            </RouterLink>
          </li>
          <li>
            <a
              :href="SITE_CONFIG.links.githubReleases"
              target="_blank"
              rel="noopener noreferrer"
              class="transition-colors hover:text-fg"
              @click="trackOutboundLink('github_releases', 'footer', SITE_CONFIG.links.githubReleases)"
            >
              GitHub Releases
            </a>
          </li>
          <li>
            <a
              :href="SITE_CONFIG.links.discord"
              target="_blank"
              rel="noopener noreferrer"
              class="transition-colors hover:text-fg"
              @click="trackOutboundLink('discord', 'footer', SITE_CONFIG.links.discord)"
            >
              Discord Community
            </a>
          </li>
        </ul>
      </div>

      <div>
        <h2 class="text-xs font-semibold text-fg">Legal</h2>
        <ul class="mt-3 space-y-2 text-xs text-muted">
          <li>
            <RouterLink to="/privacy" class="transition-colors hover:text-fg">Privacy</RouterLink>
          </li>
          <li>
            <a
              :href="SITE_CONFIG.links.githubIssues"
              target="_blank"
              rel="noopener noreferrer"
              class="transition-colors hover:text-fg"
              @click="trackOutboundLink('github_issues', 'footer', SITE_CONFIG.links.githubIssues)"
            >
              Report an Issue
            </a>
          </li>
        </ul>
      </div>
    </div>

    <div
      class="clear-divider mt-10 flex flex-col items-start justify-between gap-4 border-t pt-6 text-xs text-subtle sm:flex-row sm:items-center"
    >
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p>© {{ new Date().getFullYear() }} Mint. All rights reserved.</p>
        <button
          type="button"
          class="underline-offset-2 transition-colors hover:text-fg hover:underline"
          @click="setReducedMotion(!reducedMotion)"
        >
          {{ reducedMotion ? 'Turn animations on' : 'Reduce animations' }}
        </button>
      </div>
      <div class="flex items-center gap-2">
        <a
          v-for="social in socials"
          :key="social.label"
          :href="social.href"
          target="_blank"
          rel="noopener noreferrer"
          :aria-label="social.label"
          :title="social.label"
          class="clear-glass-inner inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-all hover:scale-105 hover:text-fg"
          @click="trackOutboundLink(social.label, 'footer_social', social.href)"
        >
          <component :is="social.icon" :size="15" weight="fill" />
        </a>
      </div>
    </div>
  </div>
  </footer>
</template>
