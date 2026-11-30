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
  gap: 16px;
  margin: -16px -24px 32px;
  padding: 28px 32px;
  border-radius: 24px;
  background: #124b64;
  background: linear-gradient(135deg in oklch, #246582, #013346);
  color: #fff;
}

h1 {
  font-size: clamp(2.5rem, 4vw, 3rem);
  letter-spacing: -0.02em;
}

.sub {
  margin: 8px 0 0;
  color: rgb(255 255 255 / 0.8);
}

/* Brødkrummerne er hvide på den blå baggrund. */
.crumbs {
  margin-bottom: 8px;
}

.crumbs :deep(a),
.crumbs :deep(span) {
  color: rgb(255 255 255 / 0.8);
}

.crumbs :deep([aria-current]) {
  color: #fff;
  font-weight: 600;
}

.crumbs :deep(.crumbs) {
  margin: 0;
}

.actions {
  display: flex;
  gap: 8px;
}

/* Knapper i toppen: hvide på blå. "Ny kunde" er udfyldt (.solid), pilene til ugerne er tekst. */
.actions :deep(button) {
  min-height: 44px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  background: none;
  color: #fff;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.actions :deep(button:hover) {
  background: rgb(255 255 255 / 0.15);
}

.actions :deep(button.solid) {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 48px;
  padding: 0 20px;
  border-radius: 12px;
  background: #fff;
  color: var(--accent);
}

.actions :deep(button.solid:hover) {
  background: var(--accent-container);
}
</style>
