<script setup>
// Molekyle: bekræftelse før en handling, der er svær at fortryde, fx "Flyt permanent" (fund 10).
// Knappen siger, hvad den gør, og ikke bare "OK".
// Forklaringen og eventuelle felter sættes ind af den side, der bruger dialogen.
import AppButton from '../atoms/AppButton.vue';

defineProps({
  title: { type: String, required: true },
  confirmLabel: { type: String, required: true },
  disabled: { type: Boolean, default: false },
});
// confirm: chefen bekræfter. cancel: chefen fortryder.
const emit = defineEmits(['confirm', 'cancel']);
</script>

<template>
  <div class="scrim" @click.self="emit('cancel')">
    <form class="dialog card" role="alertdialog" :aria-label="title" @submit.prevent="emit('confirm')">
      <h2>{{ title }}</h2>
      <slot />
      <div class="actions">
        <AppButton variant="text" @click="emit('cancel')">Annuller</AppButton>
        <AppButton type="submit" :disabled="disabled">{{ confirmLabel }}</AppButton>
      </div>
    </form>
  </div>
</template>

<style scoped>
.scrim {
  position: fixed;
  inset: 0;
  z-index: 30;
  display: grid;
  place-items: center;
  padding: var(--space-4);
  background: var(--scrim);
}

.dialog {
  display: grid;
  gap: var(--space-4);
  width: min(480px, 100%);
}

h2 {
  font-size: var(--text-xl);
}

.dialog :deep(p) {
  margin: 0;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
}
</style>
