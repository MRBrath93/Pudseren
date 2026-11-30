<script setup>
// Skabelon: medarbejderens telefon. Overskrift øverst og siden under.
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { PhCalendarBlank, PhClipboardText, PhSignOut } from '@phosphor-icons/vue';
import { useAuth } from '../../composables/useAuth.js';

const auth = useAuth();
const router = useRouter();

const initials = computed(() =>
  (auth.user.value?.name ?? '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join(''),
);

async function logout() {
  await auth.logout();
  router.replace('/login');
}
</script>

<template>
  <div class="phone">
    <header class="bar">
      <RouterLink to="/dagens-rute" class="title">I dag</RouterLink>
      <button class="avatar" type="button" :title="`Log ud (${auth.user.value?.name})`" @click="logout">
        <span aria-hidden="true">{{ initials }}</span>
        <PhSignOut weight="duotone" :size="16" aria-hidden="true" />
        <span class="visually-hidden">Log ud</span>
      </button>
    </header>
    <main class="main">
      <RouterView />
    </main>
    <!-- Faner i bunden, hvor tommelfingeren er. Skjult på kundesiden, hvor knapperne står nederst. -->
    <nav v-if="!$route.path.startsWith('/dagens-rute/kunde')" class="tabs" aria-label="Menu">
      <RouterLink to="/dagens-rute" class="tab" :class="{ active: !$route.path.startsWith('/dagens-rute/uge') }">
        <PhClipboardText weight="duotone" :size="22" aria-hidden="true" /> I dag
      </RouterLink>
      <RouterLink to="/dagens-rute/uge" class="tab" active-class="active">
        <PhCalendarBlank weight="duotone" :size="22" aria-hidden="true" /> Uge
      </RouterLink>
    </nav>
  </div>
</template>

<style scoped>
.phone {
  max-width: 520px;
  min-height: 100dvh;
  margin: 0 auto;
  display: grid;
  grid-template-rows: auto 1fr auto;
}

.tabs {
  position: sticky;
  bottom: 0;
  z-index: 5;
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: 8px 0 calc(8px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--line);
  background: var(--bg);
}

.tab {
  display: grid;
  justify-items: center;
  gap: 2px;
  min-height: 48px;
  color: var(--ink-2);
  font-size: 0.75rem;
  font-weight: 600;
  text-decoration: none;
}

.tab.active {
  color: var(--accent);
}

.bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px 8px;
}

.title {
  font-size: 1.375rem;
  font-weight: 700;
  color: var(--ink);
  text-decoration: none;
}

.avatar {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface);
  font: inherit;
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--ink);
  cursor: pointer;
}

.main {
  padding: 8px 20px calc(24px + env(safe-area-inset-bottom));
}
</style>
