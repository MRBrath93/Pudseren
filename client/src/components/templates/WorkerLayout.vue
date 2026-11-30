<script setup>
// Skabelon: medarbejderens telefon (M0 og M1 i Figma). Overskrift og initialer øverst,
// siden i midten og tre faner i bunden, hvor tommelfingeren er.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { PhCalendarBlank, PhPath, PhUser } from '@phosphor-icons/vue';
import { useAuth } from '../../composables/useAuth.js';
import { useToday } from '../../composables/useToday.js';

const auth = useAuth();
const route = useRoute();
const today = useToday();

const firstName = computed(() => (auth.user.value?.name ?? '').split(' ')[0]);
const initials = computed(() =>
  (auth.user.value?.name ?? '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join(''),
);

// Godmorgen før kl. 10, goddag til kl. 18 og godaften efter.
function greeting(hour = new Date().getHours()) {
  if (hour < 10) return 'Godmorgen';
  return hour < 18 ? 'Goddag' : 'Godaften';
}

// Overskriften følger siden. Før ruten er startet, hilser appen, ligesom chefen ville gøre om morgenen.
const title = computed(() => {
  if (route.path.startsWith('/dagens-rute/uge')) return 'Uge';
  if (route.path.startsWith('/dagens-rute/konto')) return 'Konto';
  if (route.path === '/dagens-rute' && today.done.value === 0) return `${greeting()}, ${firstName.value}`;
  return 'I dag';
});

const tabs = [
  { to: '/dagens-rute', label: 'I dag', icon: PhPath },
  { to: '/dagens-rute/uge', label: 'Uge', icon: PhCalendarBlank },
  { to: '/dagens-rute/konto', label: 'Konto', icon: PhUser },
];

// "I dag" er markeret på dagens rute og på kundesiden. De andre faner kun på deres egen side.
function isActive(tab) {
  if (tab.to !== '/dagens-rute') return route.path.startsWith(tab.to);
  return route.path === '/dagens-rute' || route.path.startsWith('/dagens-rute/kunde');
}
</script>

<template>
  <div class="phone" :class="{ bare: $route.meta.bare }">
    <header v-if="!$route.meta.bare" class="bar">
      <h1 class="title">{{ title }}</h1>
      <RouterLink to="/dagens-rute/konto" class="avatar" :aria-label="`Konto (${auth.user.value?.name})`">
        {{ initials }}
      </RouterLink>
    </header>
    <main class="main">
      <RouterView />
    </main>
    <!-- Fanerne står også på kundesiden som i mockup v2. Kun nøglekoden får hele skærmen. -->
    <nav v-if="!$route.meta.bare" class="tabs" aria-label="Menu">
      <RouterLink v-for="tab in tabs" :key="tab.to" :to="tab.to" class="tab" :class="{ active: isActive(tab) }">
        <span class="pill"><component :is="tab.icon" weight="duotone" :size="22" aria-hidden="true" /></span>
        {{ tab.label }}
      </RouterLink>
      <span class="indicator" aria-hidden="true"></span>
    </nav>
  </div>
</template>

<style scoped>
.phone {
  /* Fanernes højde. Kundesidens knapper står lige over dem (VisitActions). */
  --tabs-height: 75px;
  max-width: 520px;
  min-height: 100dvh;
  margin: 0 auto;
  display: grid;
  grid-template-rows: auto 1fr auto;
}

.bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-5) var(--space-5) var(--space-2);
}

.title {
  font-size: 1.375rem;
  font-weight: 500;
  letter-spacing: -0.01em;
}

.avatar {
  display: grid;
  place-items: center;
  flex: none;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--soft);
  font-size: var(--text-md);
  font-weight: 700;
  color: var(--ink);
  text-decoration: none;
}

.main {
  padding: var(--space-2) var(--space-5) calc(var(--space-6) + env(safe-area-inset-bottom));
}

.bare {
  grid-template-rows: 1fr;
}

.tabs {
  position: sticky;
  bottom: 0;
  z-index: 5;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  padding: 10px 0 calc(var(--space-2) + env(safe-area-inset-bottom));
  border-top: 1px solid var(--line);
  background: var(--bg);
}

.tab {
  display: grid;
  justify-items: center;
  gap: var(--space-1);
  min-height: 48px;
  color: var(--ink-2);
  font-size: var(--text-xs);
  font-weight: 500;
  text-decoration: none;
}

.pill {
  display: grid;
  place-items: center;
  width: 64px;
  height: 32px;
  border-radius: var(--radius-pill);
}

.tab.active {
  color: var(--ink);
  font-weight: 700;
}

.tab.active .pill {
  background: var(--accent-container);
  color: var(--accent);
}

/* ════════ Pillen, der glider ════════
   Der er kun én farvet pille. Den hænger fast på det aktive punkt med CSS anchor positioning
   (anchor-name på det aktive punkt, position-anchor på pillen). Når man skifter side, flytter
   ankeret sig, og pillen glider derhen i stedet for at blinke. Ingen JavaScript.
   Browsere uden anchor positioning får den almindelige baggrund på det aktive punkt (ovenfor). */
@supports (anchor-name: --a) {
  .tab.active .pill {
    anchor-name: --aktiv-fane;
    background: transparent;
  }

  .pill {
    position: relative;
    z-index: 1;
  }

  .indicator {
    position: absolute;
    position-anchor: --aktiv-fane;
    top: anchor(top);
    left: anchor(left);
    width: anchor-size(width);
    height: anchor-size(height);
    border-radius: var(--radius-pill);
    background: var(--accent-container);
    /* Samme kurve som Material: hurtig start, blød landing. */
    transition: top 0.35s cubic-bezier(0.2, 0, 0, 1), left 0.35s cubic-bezier(0.2, 0, 0, 1);
  }
}

@supports not (anchor-name: --a) {
  .indicator {
    display: none;
  }
}

</style>
