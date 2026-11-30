<script setup>
// Atom: mærke med kort tekst, fx "Ude + inde", "Kode" eller "Pudset".
// tone bestemmer farven. Farven er aldrig det eneste tegn: teksten siger altid det samme.
defineProps({
  tone: { type: String, default: 'soft' }, // soft | grey | outline | done | warn
  size: { type: String, default: 'small' }, // small | large (på telefonen)
});
</script>

<template>
  <span class="tag" :class="[tone, size]">
    <slot name="icon" />
    <slot />
  </span>
</template>

<style scoped>
.tag {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  border-radius: var(--radius-pill);
  white-space: nowrap;
}

.small {
  padding: 2px 10px;
  font-size: var(--text-xs);
}

.large {
  min-height: 40px;
  padding: 0 14px;
  font-weight: 600;
}

.soft {
  background: var(--accent-container);
  color: var(--accent);
}

.grey {
  background: var(--soft);
  color: var(--ink-2);
}

.outline {
  border: 1px solid var(--line);
  color: var(--ink);
}

.done {
  background: var(--done-container);
  color: var(--done-strong);
}

.warn {
  background: var(--warn-container);
  color: var(--warn-strong);
  font-weight: 600;
}
</style>
