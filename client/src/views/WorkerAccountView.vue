<script setup>
// Side: Konto på medarbejderens telefon. Hvem der er logget ind, og log ud.
// Log ud lå før bag initialerne, men det var svært at gætte. Nu har den sin egen fane som i mockup v2.
import { useRouter } from 'vue-router';
import { PhSignOut } from '@phosphor-icons/vue';
import { useAuth } from '../composables/useAuth.js';
import AppButton from '../components/atoms/AppButton.vue';
import InstallHint from '../components/molecules/InstallHint.vue';

const auth = useAuth();
const router = useRouter();

async function logout() {
  await auth.logout();
  router.replace('/login');
}
</script>

<template>
  <section class="account">
    <div class="who">
      <strong>{{ auth.user.value?.name }}</strong>
      <span class="muted">{{ auth.user.value?.email }}</span>
    </div>
    <InstallHint />
    <AppButton variant="outlined" size="large" class="logout" @click="logout">
      <PhSignOut weight="duotone" :size="20" aria-hidden="true" /> Log ud
    </AppButton>
  </section>
</template>

<style scoped>
.account {
  display: grid;
  gap: var(--space-6);
  padding-top: var(--space-4);
}

.who {
  display: grid;
  gap: 2px;
  padding: var(--space-5);
  border-radius: var(--radius);
  background: var(--soft);
}

.logout {
  width: 100%;
}
</style>
