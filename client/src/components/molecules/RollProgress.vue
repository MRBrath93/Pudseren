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
  margin-right: 4px;
  font-size: 1.75rem;
  font-weight: 700;
}

.label {
  margin-top: 8px;
  font-size: 0.875rem;
}

.bar {
  margin: 16px 0 12px;
}

.small {
  font-size: 0.8rem;
}
</style>
