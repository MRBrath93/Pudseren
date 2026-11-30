<script setup>
// Molekyle: de tolv måneder som knapper, der kan slås til og fra (v-model er en liste, fx [3, 6, 11]).
// Står 6 + 6, så der ikke hænger to måneder alene på en linje (heuristisk evaluering, fund 40).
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
    <span class="label">Måneder</span>
    <button
      v-for="(name, i) in MONTHS"
      :key="name"
      type="button"
      class="month"
      :aria-pressed="model.includes(i + 1)"
      :disabled="disabled"
      @click="toggle(i + 1)"
    >
      {{ name.slice(0, 3) }}
    </button>
  </div>
</template>

<style scoped>
.months {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 8px;
}

.label {
  grid-column: 1 / -1;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--ink-2);
}

.month {
  min-height: 40px;
  border: 1px solid var(--outline);
  border-radius: 8px;
  background: transparent;
  font: inherit;
  font-size: 0.875rem;
  text-transform: capitalize;
  cursor: pointer;
}

.month[aria-pressed='true'] {
  border-color: var(--accent);
  background: var(--accent);
  color: #fff;
  font-weight: 600;
}

@media (max-width: 600px) {
  .months {
    grid-template-columns: repeat(4, 1fr);
  }
}
</style>
