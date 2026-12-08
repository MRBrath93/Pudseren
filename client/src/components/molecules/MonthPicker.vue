<script setup>
// Molekyle: de tolv måneder som knapper, der kan slås til og fra (v-model er en liste, fx [3, 6, 11]).
// Står 6 + 6, så der ikke hænger to måneder alene på en linje (heuristisk evaluering, fund 40).
// Valgte måneder får et flueben som chipsene (C7 i Figma), så farven ikke er det eneste tegn.
// "Hele året" vælger alle tolv på én gang, fordi de fleste kunder pudses hver måned (brugertest, chefen).
import { computed } from 'vue';
import { PhCheck } from '@phosphor-icons/vue';
import { MONTHS } from '../../lib/months.js';

defineProps({
  disabled: { type: Boolean, default: false },
});
const model = defineModel({ type: Array, required: true });

const allMonths = computed(() => model.value.length === 12);

// Er alle valgt, fjerner knappen dem igen, så chefen kan starte forfra.
function toggleAll() {
  model.value = allMonths.value ? [] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
}

// Slår én måned til eller fra. Listen holdes i månedernes rækkefølge.
function toggle(month) {
  const next = [];
  let found = false;
  for (const m of model.value) {
    if (m === month) found = true;
    else next.push(m);
  }
  if (!found) {
    next.push(month);
    next.sort((a, b) => a - b);
  }
  model.value = next;
}
</script>

<template>
  <div class="months" role="group" aria-label="Måneder">
    <div class="head">
      <span class="label">Måneder</span>
      <button type="button" class="all" :aria-pressed="allMonths" :disabled="disabled" @click="toggleAll">
        <PhCheck v-if="allMonths" :size="14" weight="bold" aria-hidden="true" />
        Hele året
      </button>
    </div>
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

.head {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.label {
  font-size: var(--text-md);
  font-weight: 500;
  color: var(--ink-2);
}

.all,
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

.all {
  padding: 0 var(--space-4);
  border-radius: var(--radius-pill);
  text-transform: none;
}

.all[aria-pressed='true'],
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
