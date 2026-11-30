<script setup>
// Molekyle: brødkrummesti, fx "November › 4. rul › Flauenskjold".
// Hvert led har samme navn som overskriften på den side, det fører til.
defineProps({
  items: { type: Array, required: true }, // [{ label, to }]. Det sidste led er siden selv og har intet link.
});
</script>

<template>
  <nav aria-label="Brødkrummesti" class="crumbs">
    <template v-for="(item, index) in items" :key="index">
      <span v-if="index > 0" aria-hidden="true" class="sep">›</span>
      <RouterLink v-if="item.to && index < items.length - 1" :to="item.to">{{ item.label }}</RouterLink>
      <span v-else aria-current="page">{{ item.label }}</span>
    </template>
  </nav>
</template>

<style scoped>
.crumbs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  font-size: var(--text-md);
  margin-bottom: var(--space-4);
}

.crumbs a {
  color: var(--accent);
  text-decoration: none;
}

.crumbs a:hover {
  text-decoration: underline;
}

.sep {
  color: var(--ink-2);
}

[aria-current='page'] {
  font-weight: 600;
}
</style>
