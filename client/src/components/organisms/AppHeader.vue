<script setup>
import { useRouter } from 'vue-router';
import { useAuth } from '../../composables/useAuth.js';
import AppButton from '../atoms/AppButton.vue';

const auth = useAuth();
const router = useRouter();

async function logout() {
  await auth.logout();
  router.replace('/login');
}
</script>

<template>
  <header class="header">
    <strong>Pudseren</strong>
    <span class="muted">{{ auth.user.value?.name }}</span>
    <AppButton variant="outlined" @click="logout">Log ud</AppButton>
  </header>
</template>

<style scoped>
.header {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-3) var(--space-6);
  background: var(--surface);
  border-bottom: 1px solid var(--line);
}

.header strong {
  flex: 1;
}
</style>
