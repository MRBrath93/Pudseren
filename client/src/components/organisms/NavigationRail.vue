<script setup>
// Organisme: chefens hovedmenu (Navigationsrail i Figma).
// Bliver til en bundmenu på små skærme.
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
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

// Pillen vises kun, når et af punkterne er aktivt. Ellers har den intet at hænge fast på.
const route = useRoute();
const hasActive = computed(() => links.some((link) => route.path.startsWith(link.to)));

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
    <span v-if="hasActive" class="indicator" aria-hidden="true"></span>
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
  gap: var(--space-3);
  padding: var(--space-6) 0;
  border-right: 1px solid var(--line);
}

.logo {
  display: block;
  margin-bottom: var(--space-8);
  color: var(--accent);
}

.item {
  display: grid;
  justify-items: center;
  gap: var(--space-1);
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
  border-radius: var(--radius);
  transition: background-color 0.15s;
}

.label {
  font-size: var(--text-xs);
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
  gap: var(--space-4);
  width: 100%;
}

.avatar {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--soft);
  font-size: var(--text-md);
  font-weight: 700;
}


/* ════════ Pillen, der glider ════════
   Der er kun én farvet pille. Den hænger fast på det aktive punkt med CSS anchor positioning
   (anchor-name på det aktive punkt, position-anchor på pillen). Når man skifter side, flytter
   ankeret sig, og pillen glider derhen i stedet for at blinke. Ingen JavaScript.
   Browsere uden anchor positioning får den almindelige baggrund på det aktive punkt (ovenfor). */
@supports (anchor-name: --a) {
  .item.active .pill {
    anchor-name: --aktiv-menu;
    background: transparent;
  }

  .pill {
    position: relative;
    z-index: 1;
  }

  .indicator {
    position: absolute;
    position-anchor: --aktiv-menu;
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

/* På små skærme bliver rail'en til en bundmenu. */
@media (max-width: 700px) {
  .rail {
    position: fixed;
    inset: auto 0 0;
    z-index: 10;
    height: auto;
    flex-direction: row;
    gap: 0;
    padding: var(--space-3) 0 calc(var(--space-3) + env(safe-area-inset-bottom));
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
