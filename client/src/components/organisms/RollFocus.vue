<script setup>
// Organisme: det store tal øverst på siden Rul (C1 i Figma). Chefen skal kunne se med det
// samme, hvor mange kunder der mangler i det rul, der kører nu.
// Kører der ikke et rul (fx når chefen ser på en anden måned), vises hele månedens antal.
import { computed } from 'vue';
import { count, dayWord, monthName } from '../../lib/months.js';
import RollingNumber from '../atoms/RollingNumber.vue';
import ProgressBar from '../atoms/ProgressBar.vue';

const props = defineProps({
  current: { type: Object, default: null }, // rullet, der kører nu, eller null
  total: { type: Number, required: true }, // alle kunder i måneden
  rolls: { type: Number, required: true }, // antal rul i måneden
  month: { type: Number, required: true },
  today: { type: String, required: true },
  intro: { type: Boolean, default: false }, // tallet ruller op lige efter login
});

// Tallet: kunder, der mangler at blive pudset i rullet nu, eller alle kunder i måneden.
const missing = computed(() => (props.current ? props.current.customers - props.current.visited : props.total));
</script>

<template>
  <section class="focus" aria-labelledby="focus-text">
    <p class="number" aria-hidden="true"><RollingNumber :value="missing" :intro="intro" /></p>

    <template v-if="current">
      <h1 id="focus-text" class="text">
        <span class="visually-hidden">{{ missing }}</span>
        {{ missing === 1 ? 'kunde mangler' : 'kunder mangler' }} at blive pudset i {{ current.roll }}. rul.
      </h1>
      <p class="muted sub">
        {{ current.visited }} af {{ current.customers }} er pudset. Rullet slutter {{ dayWord(current.to, today) }}.
      </p>
      <ProgressBar
        :value="current.visited"
        :max="current.customers"
        :label="`${current.visited} af ${current.customers} er pudset`"
        :height="8"
        class="bar"
      />
    </template>

    <template v-else>
      <h1 id="focus-text" class="text">
        <span class="visually-hidden">{{ missing }}</span>
        {{ missing === 1 ? 'kunde skal' : 'kunder skal' }} pudses i {{ monthName(month) }}.
      </h1>
      <p class="muted sub">Fordelt på {{ count(rolls, 'rul', 'rul') }}.</p>
    </template>
  </section>
</template>

<style scoped>
/* Tallet er bevidst meget stort (overdreven minimalisme): det er det første, chefen ser. */
.number {
  margin: 0;
  font-size: clamp(8rem, 14vw, 13.75rem);
  font-weight: 700;
  line-height: 0.85;
  letter-spacing: -0.05em;
}

.text {
  /* Tæt på tallet, så tal og tekst læses som én sætning (brugertest, chefen). */
  margin-top: var(--space-3);
  font-size: clamp(1.5rem, 2.2vw, 1.875rem);
  font-weight: 500;
  letter-spacing: -0.01em;
}

.sub {
  margin: var(--space-3) 0 0;
}

.bar {
  max-width: 440px;
  margin-top: var(--space-4);
}
</style>
