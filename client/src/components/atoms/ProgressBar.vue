<script setup>
// Atom: fremdriftslinje, fx "23 af 26 på arbejdssedler" eller "3 af 9 klaret".
// tone="warn": resten af linjen er orange, så det, der mangler, kan ses (bruges i rul og byer).
// tone="done": linjen er grøn, fx når et rul er pudset færdigt.
import { computed } from 'vue';

const props = defineProps({
  value: { type: Number, required: true },
  max: { type: Number, required: true },
  label: { type: String, required: true }, // læses op af skærmlæsere
  tone: { type: String, default: 'plain' }, // plain | warn | done
  height: { type: Number, default: 6 },
});

// Hvor stor en del af linjen der er fyldt, fra 0 til 100 procent.
const percent = computed(() => (props.max ? Math.min(100, (props.value / props.max) * 100) : 0));
</script>

<template>
  <span
    class="bar"
    :class="tone"
    role="progressbar"
    :aria-valuenow="value"
    :aria-valuemax="max"
    aria-valuemin="0"
    :aria-label="label"
    :style="{ height: `${height}px` }"
  >
    <span :style="{ width: `${percent}%` }"></span>
  </span>
</template>

<style scoped>
.bar {
  display: block;
  border-radius: var(--radius-pill);
  background: var(--soft);
  overflow: hidden;
}

.bar.warn {
  background: var(--warn-track);
}

.bar span {
  display: block;
  height: 100%;
  background: var(--accent);
  transition: width 0.3s ease-out;
}

.bar.done span {
  background: var(--done);
}
</style>
