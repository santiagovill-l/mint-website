import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
import { initBrowserPerfProfile } from './utils/perf';
import { initPostHog } from './utils/posthog';
import './styles/main.css';

initBrowserPerfProfile();
initPostHog();

createApp(App).use(router).mount('#app');
