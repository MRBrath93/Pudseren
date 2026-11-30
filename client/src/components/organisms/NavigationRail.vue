<script setup>
// Organisme: chefens hovedmenu (Navigationsrail i Figma).
// Bliver til en bundmenu på små skærme.
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useAuth } from '../../composables/useAuth.js';
import { PhAddressBook, PhCalendarBlank, PhClipboardText, PhSignOut } from '@phosphor-icons/vue';
import AppLogo from '../atoms/AppLogo.vue';

const auth = useAuth();
const router = useRouter();

const links = [
  { to: '/rul', label: 'Rul', icon: PhClipboardText },
  { to: '/uge', label: 'Uge', icon: PhCalendarBlank },
  { to: '/kunder', label: 'Kunder', icon: PhAddressBook },
];

// Forbogstaver til den runde knap nederst, fx "Henrik Sørensen" -> "HS".
const initials = computed(() => {
  let result = '';
  for (const part of (auth.user.value?.name ?? '').split(' ')) {
    if (part) result += part[0].toUpperCase();
    if (result.length === 2) break;
  }
  return result;
});

async function logout() {
  await auth.logout();
  router.replace('/login');
}
</script>

<template>
  <nav class="rail" aria-label="Hovedmenu">
    <RouterLink to="/rul" class="logo"><AppLogo :height="20" /></RouterLink>
    <!-- Markeret, når adressen starter med linket, så "Rul" også er markeret inde i et rul og en by. -->
    <RouterLink
      v-for="link in links"
      :key="link.to"
      :to="link.to"
      class="item"
      :class="{ active: $route.path.startsWith(link.to) }"
    >
      <span class="pill"><component :is="link.icon" :size="22" weight="duotone" aria-hidden="true" /></span>
      <span class="label">{{ link.label }}</span>
    </RouterLink>
    <div class="account">
      <span class="avatar" :title="auth.user.value?.name">{{ initials }}</span>
      <button class="item logout" type="button" @click="logout">
        <span class="pill"><PhSignOut weight="duotone" :size="22" aria-hidden="true" /></span>
        <span class="label">Log ud</span>
      </button>
    </div>
  </nav>
</template>

<style scoped>
.rail {
  position: sticky;
  top: 0;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 24px 0;
  border-right: 1px solid var(--line);
}

.logo {
  display: block;
  margin-bottom: 32px;
  color: var(--accent);
}

.item {
  display: grid;
  justify-items: center;
  gap: 4px;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: var(--ink-2);
  text-decoration: none;
  cursor: pointer;
}

.pill {
  display: grid;
  place-items: center;
  width: 56px;
  height: 32px;
  border-radius: 16px;
  transition: background-color 0.15s;
}

.label {
  font-size: 0.75rem;
  font-weight: 600;
}

.item:hover .pill {
  background: var(--soft);
}

.item.active {
  color: var(--ink);
}

.item.active .pill {
  background: var(--accent-container);
  color: var(--accent);
}

.account {
  margin-top: auto;
  display: grid;
  justify-items: center;
  gap: 16px;
  width: 100%;
}

.avatar {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--soft);
  font-size: 0.875rem;
  font-weight: 700;
}

/* På små skærme bliver rail'en til en bundmenu. */
@media (max-width: 700px) {
  .rail {
    position: fixed;
    inset: auto 0 0;
    z-index: 10;
    height: auto;
    flex-direction: row;
    gap: 0;
    padding: 12px 0 calc(12px + env(safe-area-inset-bottom));
    border-right: 0;
    border-top: 1px solid var(--line);
    background: var(--bg);
  }

  .logo,
  .avatar {
    display: none;
  }

  .account {
    margin: 0;
    width: auto;
    flex: 1;
  }
}
</style>
