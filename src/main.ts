import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
import { initBrowserPerfProfile } from './utils/perf';
import { capturePostHogException, initPostHog } from './utils/posthog';
import './utils/motionPreference';
import './styles/main.css';

initBrowserPerfProfile();
initPostHog();

const app = createApp(App);

app.config.errorHandler = (err, _instance, info) => {
  capturePostHogException(err, { vue_lifecycle_hook: info });
};

app.use(router).mount('#app');
