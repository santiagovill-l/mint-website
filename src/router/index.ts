import { createRouter, createWebHistory } from 'vue-router';
import HomePage from '@/pages/HomePage.vue';
import { applyRouteSeo } from '@/composables/useSeo';
import { capturePostHogPageview } from '@/utils/posthog';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomePage,
    },
    {
      path: '/features',
      name: 'features',
      component: () => import('@/pages/FeaturesPage.vue'),
    },
    {
      path: '/download',
      name: 'download',
      component: () => import('@/pages/DownloadPage.vue'),
    },
    {
      path: '/changelog',
      name: 'changelog',
      component: () => import('@/pages/ChangelogPage.vue'),
    },
    {
      path: '/support',
      name: 'support',
      component: () => import('@/pages/SupportPage.vue'),
    },
    {
      path: '/privacy',
      name: 'privacy',
      component: () => import('@/pages/PrivacyPage.vue'),
    },
    {
      // A Discord "Listen along" button: hands the room code to the app.
      path: '/listen/:code',
      name: 'listen-join',
      component: () => import('@/pages/ListenJoinPage.vue'),
    },
    {
      // A song, album, artist or playlist shared from Mint: hands it to the app.
      path: '/open/:link(.*)*',
      alias: '/open',
      name: 'open-link',
      component: () => import('@/pages/OpenLinkPage.vue'),
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition;
    if (to.hash) return { el: to.hash, behavior: 'smooth' };
    return { top: 0 };
  },
});

router.afterEach((to) => {
  applyRouteSeo(to.path);
  capturePostHogPageview(to.fullPath);
});

export default router;
