<script setup>
// Side: Konto på medarbejderens telefon. Hvem der er logget ind, profilbilledet og log ud.
// Log ud lå før bag initialerne, men det var svært at gætte. Nu har den sin egen fane som i mockup v2.
import { useRouter } from 'vue-router';
import { PhSignOut } from '@phosphor-icons/vue';
import { useAuth } from '../composables/useAuth.js';
import AppButton from '../components/atoms/AppButton.vue';
import InstallHint from '../components/molecules/InstallHint.vue';
import ProfileCard from '../components/molecules/ProfileCard.vue';

const auth = useAuth();
const router = useRouter();

// Logger ud og sender medarbejderen tilbage til log ind.
async function logout() {
  await auth.logout();
  router.replace('/login');
}
</script>

<template>
  <section class="account">
    <ProfileCard class="who" />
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
  padding: var(--space-5);
  border-radius: var(--radius);
  background: var(--soft);
}

.logout {
  width: 100%;
}
</style>
