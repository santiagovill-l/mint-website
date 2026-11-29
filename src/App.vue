<script setup lang="ts">
import { useRoute } from 'vue-router';
import { Analytics } from '@vercel/analytics/vue';
import { SpeedInsights } from '@vercel/speed-insights/vue';
import SiteHeader from '@/components/SiteHeader.vue';
import SiteFooter from '@/components/SiteFooter.vue';
import WebGLAmbientBackground from '@/components/WebGLAmbientBackground.vue';

const currentRoute = useRoute();
</script>

<template>
  <div class="relative flex min-h-dvh flex-col text-fg">
    <Analytics />
    <SpeedInsights :route="currentRoute.path" />
    <WebGLAmbientBackground />

    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-btn-primary-bg focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-btn-primary-fg"
    >
      Skip to content
    </a>

    <SiteHeader />

    <main id="main-content" class="relative z-10 flex-1">
      <RouterView v-slot="{ Component, route }">
        <div :key="route.path" class="page-unfold">
          <component :is="Component" />
        </div>
      </RouterView>
    </main>

    <SiteFooter class="relative z-10" />
  </div>
</template>

<style scoped>
/* Transform-only unfold: avoids opacity < 1 on the page ancestor, which in Chromium
   creates a Backdrop Root and delays backdrop-filter refraction until the transition ends. */
.page-unfold {
  animation: mint-page-unfold 280ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
}

@keyframes mint-page-unfold {
  from {
    transform: translateY(14px);
  }
  to {
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .page-unfold {
    animation: none;
  }
}
</style>
