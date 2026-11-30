<script setup>
// Organisme: medarbejderens tre knapper (M2 i Figma), nederst hvor tommelfingeren er.
// "Pudset" er stor og står alene, så den er let at ramme. "Ikke muligt" er rød, så den ikke trykkes ved en fejl.
// Slot'en over knapperne bruges til fortryd-beskeden.
import { PhCheck } from '@phosphor-icons/vue';

defineProps({
  disabled: { type: Boolean, default: false },
});
const emit = defineEmits(['done', 'not-home', 'not-possible']);
</script>

<template>
  <div class="actions">
    <slot />
    <button class="btn btn-primary btn-large done" type="button" :disabled="disabled" @click="emit('done')">
      <PhCheck weight="duotone" :size="22" aria-hidden="true" /> Pudset
    </button>
    <div class="two">
      <button class="btn btn-large" type="button" :disabled="disabled" @click="emit('not-home')">Ikke hjemme</button>
      <button class="btn btn-large danger" type="button" :disabled="disabled" @click="emit('not-possible')">Ikke muligt</button>
    </div>
  </div>
</template>

<style scoped>
.actions {
  position: sticky;
  bottom: 0;
  display: grid;
  gap: 12px;
  margin-top: auto;
  padding: 16px 0 calc(8px + env(safe-area-inset-bottom));
  background: linear-gradient(to top, var(--bg) 80%, transparent);
}

/* Fortryd står over knapperne med afstand, så den ikke rammes ved et uheld. */
.actions :deep(.toast) {
  margin-bottom: 24px;
}

.done {
  min-height: 64px;
  font-size: 1.2rem;
}

.two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.danger {
  color: var(--danger);
  border-color: var(--danger);
}

.danger:hover {
  background: var(--danger-container);
}
</style>
