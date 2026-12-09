<script setup>
// Atom: rund avatar med brugerens billede eller forbogstaver, fx "LJ" for Lars Jensen (Avatar i Figma).
// Med "to" bliver avataren et link til brugerens Konto-side.
import { computed, ref, watch } from 'vue';

const props = defineProps({
  name: { type: String, default: '' },
  size: { type: Number, default: 40 },
  to: { type: [String, Object], default: null },
  src: { type: String, default: null }, // profilbilledet. Uden billede vises forbogstaverne.
});

// Højst to forbogstaver: fra det første og det andet ord i navnet.
const initials = computed(() => {
  let result = '';
  for (const part of props.name.split(' ')) {
    if (!part) continue;
    result += part[0].toUpperCase();
    if (result.length === 2) break;
  }
  return result;
});

// Kan billedet ikke hentes, vises forbogstaverne i stedet for et tomt felt.
const failed = ref(false);
watch(
  () => props.src,
  () => (failed.value = false),
);
const showImage = computed(() => Boolean(props.src) && !failed.value);
</script>

<template>
  <RouterLink v-if="to" :to="to" class="avatar" :style="{ width: `${size}px`, height: `${size}px` }" :aria-label="`Konto (${name})`">
    <img v-if="showImage" :src="src" alt="" @error="failed = true" />
    <template v-else>{{ initials }}</template>
  </RouterLink>
  <span v-else class="avatar" :style="{ width: `${size}px`, height: `${size}px` }" :title="name">
    <img v-if="showImage" :src="src" alt="" @error="failed = true" />
    <template v-else>{{ initials }}</template>
  </span>
</template>

<style scoped>
.avatar {
  display: grid;
  place-items: center;
  flex: none;
  overflow: hidden;
  border-radius: 50%;
  background: var(--soft);
  font-size: var(--text-md);
  font-weight: 700;
  color: var(--ink);
  text-decoration: none;
}

img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
