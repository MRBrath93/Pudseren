<script setup>
// Molekyle: pile til forrige og næste periode, fx "‹ november 2026 ›" eller "‹ Uge 48 ›".
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import IconButton from '../atoms/IconButton.vue';

defineProps({
  label: { type: String, required: true },
  unit: { type: String, required: true }, // "måned" eller "uge", til knappernes tekst for skærmlæsere
});
// step: -1 for forrige og 1 for næste.
const emit = defineEmits(['step']);
</script>

<template>
  <div class="nav">
    <IconButton :label="`Forrige ${unit}`" @click="emit('step', -1)"><ChevronLeft :size="20" aria-hidden="true" /></IconButton>
    <p class="muted">{{ label }}</p>
    <IconButton :label="`Næste ${unit}`" @click="emit('step', 1)"><ChevronRight :size="20" aria-hidden="true" /></IconButton>
  </div>
</template>

<style scoped>
.nav {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  margin-bottom: var(--space-2);
}

p {
  margin: 0;
  min-width: 120px;
  text-align: center;
}
</style>
