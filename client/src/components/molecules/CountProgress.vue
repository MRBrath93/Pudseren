<script setup>
// Molekyle: det store tal på en bunke, fx "26 kunder", med en linje og "23 af 26 på arbejdssedler".
// Den orange del af linjen er de kunder, der mangler en seddel.
import ProgressBar from '../atoms/ProgressBar.vue';

defineProps({
  total: { type: Number, required: true },
  placed: { type: Number, required: true },
});
</script>

<template>
  <span class="count-progress">
    <span><span class="big">{{ total }}</span> kunder</span>
    <ProgressBar :value="placed" :max="total" tone="warn" :label="`${placed} af ${total} på arbejdssedler`" class="bar" />
    <span class="muted small">{{ placed }} af {{ total }} på arbejdssedler</span>
  </span>
</template>

<style scoped>
.count-progress {
  display: grid;
}

.big {
  font-size: 1.75rem;
  font-weight: 800;
}

.bar {
  margin: 12px 0 6px;
}

.small {
  font-size: 0.8rem;
}
</style>
