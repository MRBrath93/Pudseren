<script setup>
// Molekyle: brødkrummesti, fx "November › 4. rul › Flauenskjold".
// Hvert led har samme navn som overskriften på den side, det fører til.
// Foran stien står en tydelig tilbage-knap til niveauet over, fordi chefen ikke brugte stien i brugertesten.
import { computed } from 'vue';
import { ChevronLeft } from '@lucide/vue';

const props = defineProps({
  items: { type: Array, required: true }, // [{ label, to }]. Det sidste led er siden selv og har intet link.
});

// Niveauet lige over siden, fx 4. rul, når man står i Flauenskjold.
const parent = computed(() => {
  const item = props.items[props.items.length - 2];
  return item?.to ? item : null;
});
</script>

<template>
  <nav aria-label="Brødkrummesti" class="crumbs">
    <RouterLink v-if="parent" :to="parent.to" class="back" :aria-label="`Tilbage til ${parent.label}`">
      <ChevronLeft :size="16" aria-hidden="true" /> Tilbage
    </RouterLink>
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
  align-items: center;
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

/* Tilbage-knappen er en lille pille med kant, så den ligner noget, man kan trykke på. */
.crumbs .back {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  min-height: 32px;
  margin-right: var(--space-2);
  padding: 0 var(--space-3) 0 var(--space-2);
  border: 1px solid var(--outline);
  border-radius: var(--radius-pill);
  font-weight: 600;
}

.crumbs .back:hover {
  background: var(--accent-container);
  text-decoration: none;
}

.sep {
  color: var(--ink-2);
}

[aria-current='page'] {
  font-weight: 600;
}
</style>
