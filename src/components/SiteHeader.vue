<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { PhArrowUpRight, PhList, PhX } from '@phosphor-icons/vue';
import MintMark from './MintMark.vue';
import { NAV_LINKS } from '@/config/site';
import { useTheme } from '@/composables/useTheme';
import { trackCtaClicked, trackOutboundLink } from '@/utils/posthog';

useTheme();
const route = useRoute();
const mobileMenuOpen = ref(false);
const isAtTop = ref(true);

function onScroll(): void {
  isAtTop.value = window.scrollY <= 12;
}

onMounted(() => {
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
});

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll);
});

watch(
  () => route.fullPath,
  () => {
    mobileMenuOpen.value = false;
  },
);
</script>

<template>
  <header
    class="sticky top-0 z-40 px-4 transition-[padding] duration-300 ease-out sm:px-6"
    :class="isAtTop ? 'pt-0' : 'pt-3.5'"
  >
    <div class="relative mx-auto max-w-[780px]">
      <!-- Supaste-style concave notch corners (instant hide on detach so they never float) -->
      <svg
        aria-hidden="true"
        width="18"
        height="18"
        viewBox="0 0 18 18"
        class="pointer-events-none absolute -left-[18px] top-0 hidden md:block"
        :class="
          isAtTop
            ? 'opacity-100 transition-opacity duration-200 delay-100'
            : 'opacity-0 transition-opacity duration-75'
        "
      >
        <path d="M18 0H0C9.941 0 18 8.059 18 18V0Z" fill="rgba(9, 9, 12, 0.86)" />
      </svg>
      <svg
        aria-hidden="true"
        width="18"
        height="18"
        viewBox="0 0 18 18"
        class="pointer-events-none absolute -right-[18px] top-0 hidden md:block"
        :class="
          isAtTop
            ? 'opacity-100 transition-opacity duration-200 delay-100'
            : 'opacity-0 transition-opacity duration-75'
        "
      >
        <path d="M0 0H18C8.059 0 0 8.059 0 18V0Z" fill="rgba(9, 9, 12, 0.86)" />
      </svg>

      <nav
        aria-label="Primary"
        class="mint-nav flex items-center justify-between px-2.5 pl-4"
        :class="isAtTop ? 'mint-nav--docked' : 'mint-nav--floating'"
      >
        <RouterLink
          to="/"
          class="inline-flex items-center gap-2 text-sm font-semibold tracking-[-0.02em] text-fg transition-opacity hover:opacity-80"
        >
          <MintMark :size="18" />
          <span>Mint</span>
        </RouterLink>

        <div class="hidden items-center gap-1 md:flex">
          <template v-for="link in NAV_LINKS" :key="link.label">
            <a
              v-if="link.href"
              :href="link.href"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[13px] font-medium text-muted transition-colors hover:text-fg"
              @click="trackOutboundLink(link.label.toLowerCase(), 'header_nav', link.href)"
            >
              {{ link.label }}
              <PhArrowUpRight :size="12" weight="bold" aria-hidden="true" />
              <span class="sr-only">(opens in a new tab)</span>
            </a>
            <RouterLink
              v-else-if="link.to"
              :to="link.to"
              class="rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors"
              :class="
                route.path === link.to
                  ? 'clear-glass-inner text-fg'
                  : 'text-muted hover:text-fg'
              "
            >
              {{ link.label }}
            </RouterLink>
          </template>
        </div>

        <div class="flex items-center gap-1.5">
          <RouterLink
            to="/download"
            class="inline-flex h-8 items-center rounded-full bg-btn-primary-bg px-4 text-[12px] font-semibold text-btn-primary-fg transition-colors hover:bg-btn-primary-hover"
            @click="trackCtaClicked('header_download', 'header', '/download')"
          >
            Download
          </RouterLink>

          <button
            type="button"
            class="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-white/10 hover:text-fg md:hidden"
            :aria-expanded="mobileMenuOpen"
            aria-controls="mobile-nav"
            aria-label="Toggle navigation menu"
            @click="mobileMenuOpen = !mobileMenuOpen"
          >
            <PhX v-if="mobileMenuOpen" :size="17" />
            <PhList v-else :size="17" />
          </button>
        </div>
      </nav>
    </div>

    <div
      v-if="mobileMenuOpen"
      id="mobile-nav"
      class="clear-glass mx-auto mt-2 max-w-[780px] rounded-2xl p-3 md:hidden"
    >
      <div class="flex flex-col gap-1">
        <template v-for="link in NAV_LINKS" :key="link.label">
          <a
            v-if="link.href"
            :href="link.href"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-medium text-muted transition-colors hover:text-fg"
            @click="trackOutboundLink(link.label.toLowerCase(), 'header_mobile_nav', link.href)"
          >
            {{ link.label }}
            <PhArrowUpRight :size="13" weight="bold" aria-hidden="true" />
            <span class="sr-only">(opens in a new tab)</span>
          </a>
          <RouterLink
            v-else-if="link.to"
            :to="link.to"
            class="rounded-xl px-3 py-2 text-sm font-medium transition-colors"
            :class="
              route.path === link.to
                ? 'clear-glass-inner text-fg'
                : 'text-muted hover:text-fg'
            "
          >
            {{ link.label }}
          </RouterLink>
        </template>
      </div>
    </div>
  </header>
</template>

<style scoped>
.mint-nav {
  border: none;
  outline: none;
  backdrop-filter: saturate(185%) blur(24px);
  -webkit-backdrop-filter: saturate(185%) blur(24px);
  box-shadow: 0 14px 36px rgb(0 0 0 / 34%);
  transition:
    background-color 280ms cubic-bezier(0.32, 0.72, 0, 1),
    border-radius 280ms cubic-bezier(0.32, 0.72, 0, 1),
    height 280ms cubic-bezier(0.32, 0.72, 0, 1);
}

.mint-nav--docked {
  height: 52px;
  border-radius: 0 0 22px 22px;
  background-color: rgba(9, 9, 12, 0.86);
}

.mint-nav--floating {
  height: 48px;
  border-radius: 9999px;
  background-color: rgba(255, 255, 255, 0.09);
}
</style>
