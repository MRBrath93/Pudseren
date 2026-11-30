<script setup>
// Molekyle: bekræftelse før en handling, der er svær at fortryde, fx "Flyt permanent" (fund 10).
// Knappen siger, hvad den gør, ikke bare "OK". Indholdet (forklaring og evt. felter) sættes ind i slot'en.
defineProps({
  title: { type: String, required: true },
  confirmLabel: { type: String, required: true },
  disabled: { type: Boolean, default: false },
});
const emit = defineEmits(['confirm', 'cancel']);
</script>

<template>
  <div class="scrim" @click.self="emit('cancel')">
    <form class="dialog card" role="alertdialog" :aria-label="title" @submit.prevent="emit('confirm')">
      <h2>{{ title }}</h2>
      <slot />
      <div class="actions">
        <button type="button" class="btn btn-text" @click="emit('cancel')">Annuller</button>
        <button type="submit" class="btn btn-primary" :disabled="disabled">{{ confirmLabel }}</button>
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
  padding: 16px;
  background: rgb(1 51 70 / 0.55);
}

.dialog {
  display: grid;
  gap: 16px;
  width: min(480px, 100%);
}

h2 {
  font-size: 1.25rem;
}

.dialog :deep(p) {
  margin: 0;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
