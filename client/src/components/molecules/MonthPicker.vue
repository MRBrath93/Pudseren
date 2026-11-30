<script setup>
// Molekyle: de tolv måneder som knapper, der kan slås til og fra (v-model er en liste, fx [3, 6, 11]).
// Står 6 + 6, så der ikke hænger to måneder alene på en linje (heuristisk evaluering, fund 40).
// Valgte måneder får et flueben som chipsene (C7 i Figma), så farven ikke er det eneste tegn.
import { PhCheck } from '@phosphor-icons/vue';
import { MONTHS } from '../../lib/months.js';

defineProps({
  disabled: { type: Boolean, default: false },
});
const model = defineModel({ type: Array, required: true });

function toggle(month) {
  model.value = model.value.includes(month) ? model.value.filter((m) => m !== month) : [...model.value, month].sort((a, b) => a - b);
}
</script>

<template>
  <div class="months" role="group" aria-label="Måneder">
    <span class="label">Pudses i</span>
    <button
      v-for="(name, i) in MONTHS"
      :key="name"
      type="button"
      class="month"
      :aria-pressed="model.includes(i + 1)"
      :disabled="disabled"
      @click="toggle(i + 1)"
    >
      <PhCheck v-if="model.includes(i + 1)" :size="14" weight="bold" aria-hidden="true" />
      {{ name.slice(0, 3) }}
    </button>
  </div>
</template>

<style scoped>
.months {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: var(--space-2);
}

.label {
  grid-column: 1 / -1;
  font-size: var(--text-md);
  font-weight: 500;
  color: var(--ink-2);
}

.month {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-1);
  min-height: 40px;
  border: 1px solid var(--outline);
  border-radius: var(--radius-sm);
  background: transparent;
  font: inherit;
  font-size: var(--text-md);
  text-transform: capitalize;
  cursor: pointer;
}

.month[aria-pressed='true'] {
  border-color: var(--accent-container);
  background: var(--accent-container);
  color: var(--accent);
  font-weight: 600;
}

@media (max-width: 600px) {
  .months {
    grid-template-columns: repeat(4, 1fr);
  }
}
</style>
