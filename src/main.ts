import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
import { initBrowserPerfProfile } from './utils/perf';
import './styles/main.css';

initBrowserPerfProfile();

createApp(App).use(router).mount('#app');
