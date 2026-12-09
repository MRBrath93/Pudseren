<script setup>
// Organisme: den blå top på Kunder og Ugeoversigt (C8 og C10 i mockup v2).
// Samme blå som bunkerne, så siderne føles som en del af samme app.
// Slots: crumbs (brødkrummer over titlen), standard (linjen under titlen) og actions (knapper til højre).
defineProps({
  title: { type: String, required: true },
});
</script>

<template>
  <header class="banner">
    <div>
      <div v-if="$slots.crumbs" class="crumbs"><slot name="crumbs" /></div>
      <h1>{{ title }}</h1>
      <p v-if="$slots.default" class="sub"><slot /></p>
    </div>
    <div v-if="$slots.actions" class="actions"><slot name="actions" /></div>
  </header>
</template>

<style scoped>
.banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-4);
  margin: -16px -24px var(--space-8);
  padding: 28px var(--space-8);
  border-radius: 24px;
  background: var(--accent-flat);
  background: var(--accent-gradient);
  color: var(--on-accent);
}

h1 {
  font-size: clamp(2.5rem, 4vw, 3rem);
  letter-spacing: -0.02em;
}

.sub {
  margin: var(--space-2) 0 0;
  color: var(--on-accent-muted);
}

/* Brødkrummerne er hvide på den blå baggrund. Reglerne nævner BreadCrumbs' egen .crumbs, så de vejer
   tungere end BreadCrumbs' blå farver, uanset hvilken CSS-fil browseren indlæser sidst. */
.crumbs {
  margin-bottom: var(--space-2);
}

.crumbs :deep(.crumbs) {
  margin: 0;
}

.crumbs :deep(.crumbs a),
.crumbs :deep(.crumbs span) {
  color: var(--on-accent-muted);
}

.crumbs :deep(.crumbs [aria-current]) {
  color: var(--on-accent);
  font-weight: 600;
}

.crumbs :deep(.crumbs .back) {
  border-color: var(--on-accent-muted);
  color: var(--on-accent);
}

.crumbs :deep(.crumbs .back:hover) {
  background: var(--on-accent-fill);
}

.actions {
  display: flex;
  gap: var(--space-2);
}

/* Knapper i toppen: hvide på blå. "Ny kunde" er udfyldt (.solid), pilene til ugerne er tekst. */
.actions :deep(button) {
  min-height: 44px;
  padding: 0 14px;
  border: 0;
  border-radius: var(--radius-pill);
  background: none;
  color: var(--on-accent);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.actions :deep(button:hover) {
  background: var(--on-accent-fill);
}

.actions :deep(button.solid) {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: 48px;
  padding: 0 var(--space-5);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--accent);
}

.actions :deep(button.solid:hover) {
  background: var(--accent-container);
}
</style>
