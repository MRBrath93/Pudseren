// Starter appen med siderne, skriften og de fælles farver og afstande fra base.css.
import { createApp } from 'vue';
import App from './App.vue';
import router from './router/index.js';
// Figtree som i mockups v2. Skriften ligger som en fil i appen og hentes ikke fra Google,
// så brugerens IP-adresse ikke sendes til en tredjepart.
import '@fontsource-variable/figtree';
import './base.css';

createApp(App).use(router).mount('#app');
