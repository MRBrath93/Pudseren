<script setup>
// Atom: rund avatar med brugerens forbogstaver, fx "LJ" for Lars Jensen (Avatar i Figma).
// Med "to" bliver den et link, fx til medarbejderens Konto-side.
import { computed } from 'vue';

const props = defineProps({
  name: { type: String, default: '' },
  size: { type: Number, default: 40 },
  to: { type: [String, Object], default: null },
});

// Højst to forbogstaver: det første og det andet ord i navnet.
const initials = computed(() => {
  let result = '';
  for (const part of props.name.split(' ')) {
    if (!part) continue;
    result += part[0].toUpperCase();
    if (result.length === 2) break;
  }
  return result;
});
</script>

<template>
  <RouterLink v-if="to" :to="to" class="avatar" :style="{ width: `${size}px`, height: `${size}px` }" :aria-label="`Konto (${name})`">
    {{ initials }}
  </RouterLink>
  <span v-else class="avatar" :style="{ width: `${size}px`, height: `${size}px` }" :title="name">{{ initials }}</span>
</template>

<style scoped>
.avatar {
  display: grid;
  place-items: center;
  flex: none;
  border-radius: 50%;
  background: var(--soft);
  font-size: var(--text-md);
  font-weight: 700;
  color: var(--ink);
  text-decoration: none;
}
</style>
