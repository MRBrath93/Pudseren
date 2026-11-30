<script setup>
// Atom: rund knap med kun et ikon, fx pilene til rækkefølgen. label er påkrævet,
// fordi en knap uden tekst ellers ikke kan læses op af en skærmlæser.
defineProps({
  label: { type: String, required: true },
  size: { type: Number, default: 36 },
  bordered: { type: Boolean, default: false },
});
</script>

<template>
  <button type="button" class="icon" :class="{ bordered }" :aria-label="label" :style="{ width: `${size}px`, height: `${size}px` }">
    <slot />
  </button>
</template>

<style scoped>
.icon {
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--ink-2);
  cursor: pointer;
}

.bordered {
  border: 1px solid var(--line);
}

.icon:hover:not(:disabled) {
  background: var(--soft);
  color: var(--ink);
}

.icon:disabled {
  opacity: 0.3;
  cursor: default;
}
</style>
