<script setup>
// Molekyle: midten af en rul-bunke (C1 i Figma): "38 kunder", hvor rullet er, en linje og
// "31 af 38 pudset". Før rullet starter, viser linjen i stedet, hvor mange der er på arbejdssedler.
import { computed } from 'vue';
import ProgressBar from '../atoms/ProgressBar.vue';

const props = defineProps({
  total: { type: Number, required: true },
  label: { type: String, required: true }, // fx "I gang · slutter i morgen"
  value: { type: Number, required: true }, // pudset, eller placeret på sedler før start
  started: { type: Boolean, default: false }, // true: tæl pudsede. false: tæl placerede
});

// Teksten under linjen, fx "31 af 38 pudset".
const caption = computed(() => (props.started
  ? `${props.value} af ${props.total} pudset`
  : `${props.value} af ${props.total} på arbejdssedler`));

// Grøn, når alle er pudset. Orange rest, når nogen mangler en seddel.
const tone = computed(() => {
  if (!props.started) return 'warn';
  return props.value === props.total ? 'done' : 'plain';
});
</script>

<template>
  <span class="roll-progress">
    <span><span class="big">{{ total }}</span> kunder</span>
    <span class="muted label">{{ label }}</span>
    <ProgressBar :value="value" :max="total" :tone="tone" :label="caption" class="bar" />
    <span class="muted small">{{ caption }}</span>
  </span>
</template>

<style scoped>
.roll-progress {
  display: grid;
}

.big {
  margin-right: var(--space-1);
  font-size: var(--text-2xl);
  font-weight: 700;
}

.label {
  margin-top: var(--space-2);
  font-size: var(--text-md);
}

.bar {
  margin: var(--space-4) 0 var(--space-3);
}

.small {
  font-size: var(--text-sm);
}
</style>
