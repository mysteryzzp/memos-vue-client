import { createApp } from 'vue';
import App from './App.vue';
import { initTheme } from './composables/useTheme';
import './index.css';

initTheme();

createApp(App).mount('#app');
