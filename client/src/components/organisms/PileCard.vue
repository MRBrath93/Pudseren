<script setup>
// Organisme: et kort, der ligner en bunke papkort (Bunke i Figma).
// Bruges til rul på dashboardet og til byer i et rul. Kortene under det øverste er blå i
// forskellig styrke, så det ligner chefens bunker. Hele kortet er et link med en pil, så det
// tydeligt kan klikkes.
import { ChevronRight } from '@lucide/vue';

defineProps({
  to: { type: [String, Object], required: true },
  number: { type: [String, Number], required: true },
  title: { type: String, default: '' },
  current: { type: Boolean, default: false }, // det rul, der kører nu, får en mørk kant
});
</script>

<template>
  <RouterLink :to="to" class="pile" :class="{ current }">
    <span class="face">
    <span class="top">
      <span>
        <strong class="number">{{ number }}</strong>
        <span v-if="title" class="title">{{ title }}</span>
      </span>
      <span class="arrow" aria-hidden="true"><ChevronRight :size="20" /></span>
    </span>
    <span class="body"><slot /></span>
    <span v-if="$slots.status" class="status"><slot name="status" /></span>
    </span>
  </RouterLink>
</template>

<style scoped>
.pile {
  position: relative;
  /* isolation: kortene under bliver liggende under det øverste, også når det trykkes ned. */
  isolation: isolate;
  display: block;
  /* Plads til kortene under det øverste. */
  margin: 0 12px 12px 0;
  border-radius: var(--radius);
  color: var(--ink);
  text-decoration: none;
  transition: transform 0.15s ease-out;
}

.face {
  display: grid;
  grid-template-rows: auto 1fr auto;
  height: 100%;
  min-height: 220px;
  border: 1px solid rgb(11 12 15 / 0.1);
  border-radius: var(--radius);
  background: var(--surface);
  box-shadow: 0 1px 2px rgb(11 12 15 / 0.06);
  overflow: hidden;
}

.current .face {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}

/* De to kort under det øverste: lige, ikke drejede, og i blå nuancer. */
.pile::before,
.pile::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: var(--radius);
  z-index: -1;
}

.pile::before {
  transform: translate(6px, 6px);
  background: #b9d3de;
}

.pile::after {
  transform: translate(12px, 12px);
  background: #dce9ef;
  z-index: -2;
}

/* Feedback med det samme, når der trykkes. */
.pile:active {
  transform: scale(0.98);
}

.top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding: 16px 20px;
  background: #124b64;
  background: linear-gradient(135deg in oklch, #246582, #013346);
  color: #fff;
}

.number {
  display: block;
  font-size: 1.75rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.1;
}

.title {
  font-size: 0.9rem;
  opacity: 0.85;
}

.arrow {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: rgb(255 255 255 / 0.15);
}

.body {
  display: block;
  padding: 16px 20px;
}

.status {
  display: grid;
  gap: 4px;
  padding: 12px 20px 16px;
  border-top: 1px solid var(--line);
  font-size: 0.875rem;
}

@media (prefers-reduced-motion: reduce) {
  .pile:active {
    transform: none;
  }
}
</style>
