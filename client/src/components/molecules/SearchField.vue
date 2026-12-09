<script setup>
// Molekyle: søgefelt med ikon og skjult label til skærmlæsere.
// Når der står noget i feltet, kommer et kryds, der tømmer det (brugertest, chefen).
import { PhMagnifyingGlass, PhX } from '@phosphor-icons/vue';

defineProps({
  label: { type: String, required: true },
});

// Teksten i søgefeltet. Siden får besked, når den ændrer sig (v-model).
const model = defineModel({ type: String, default: '' });
</script>

<template>
  <label class="search">
    <PhMagnifyingGlass weight="duotone" :size="20" aria-hidden="true" />
    <span class="visually-hidden">{{ label }}</span>
    <input v-model="model" type="search" :placeholder="label" />
    <button v-if="model" type="button" class="clear" aria-label="Ryd søgning" @click.prevent="model = ''">
      <PhX :size="18" aria-hidden="true" />
    </button>
  </label>
</template>

<style scoped>
.search {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-height: 48px;
  padding: 0 var(--space-5);
  border-radius: var(--radius-pill);
  background: var(--soft);
  color: var(--ink-2);
}

.search input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  font: inherit;
  color: var(--ink);
}

.search input:focus {
  outline: none;
}

/* Browserens eget lille kryds skjules, så der kun er ét. */
.search input::-webkit-search-cancel-button {
  display: none;
}

.clear {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  margin-right: calc(var(--space-2) * -1);
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--ink-2);
  cursor: pointer;
}

.clear:hover {
  background: var(--line);
  color: var(--ink);
}

.search:focus-within {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}
</style>
