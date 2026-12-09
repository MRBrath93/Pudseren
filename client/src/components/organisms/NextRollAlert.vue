<script setup>
// Organisme: den gule boks på siden Rul (C1 i Figma). Fortæller, hvad der mangler i det næste
// rul, før det kan godkendes, med en knap ved hvert problem (heuristisk evaluering, fund 2 og 24).
// Er der intet i vejen, siger boksen bare, at rullet er klar.
import { computed } from 'vue';
import { PhCheckCircle, PhWarningCircle } from '@phosphor-icons/vue';
import { count, dayWord, mondayOf, periodQuery } from '../../lib/months.js';
import { problemSummary } from '../../lib/problems.js';
import AppButton from '../atoms/AppButton.vue';

const props = defineProps({
  roll: { type: Object, required: true },
  period: { type: Object, required: true }, // { year, month } til adresserne
  today: { type: String, required: true },
});

// Det, der mangler, lagt sammen: kunder uden seddel og sedler uden medarbejder og dag.
const summary = computed(() => problemSummary(props.roll.problems));
// "starter i morgen" eller "starter 8. december".
const when = computed(() => `starter ${dayWord(props.roll.from, props.today)}`);
// Linket til rullets side.
const rollLink = computed(() => `/rul/${props.roll.roll}?${periodQuery(props.period)}`);
// Ugeoversigten for rullets første uge.
const weekFrom = computed(() => mondayOf(props.roll.from));

// Linket til byen, hvor problemet kan rettes, i samme måned.
function townLink(town) {
  return `/rul/${props.roll.roll}/${encodeURIComponent(town)}?${periodQuery(props.period)}`;
}
</script>

<template>
  <section class="alert" :class="{ ready: !roll.problems.length }" aria-labelledby="alert-title">
    <!-- Det mest sandsynlige først: der mangler noget. -->
    <template v-if="roll.problems.length">
      <h2 id="alert-title" class="title">
        <PhWarningCircle weight="duotone" :size="20" aria-hidden="true" />
        {{ roll.roll }}. rul {{ when }} og kan ikke godkendes endnu
      </h2>
      <div v-for="t in summary.towns" :key="t.town" class="row">
        <span>{{ count(t.count, 'kunde', 'kunder') }} i {{ t.town }} mangler at blive placeret på en arbejdsseddel.</span>
        <AppButton variant="outlined" :to="townLink(t.town)" class="action">Gå til {{ t.town }}</AppButton>
      </div>
      <div v-if="summary.unassigned" class="row">
        <span>{{ count(summary.unassigned, 'arbejdsseddel', 'arbejdssedler') }} mangler medarbejder og dag.</span>
        <AppButton variant="outlined" :to="{ path: '/uge', query: { from: weekFrom } }" class="action">Fordel i ugeoversigten</AppButton>
      </div>
    </template>

    <template v-else>
      <h2 id="alert-title" class="title">
        <PhCheckCircle weight="duotone" :size="20" aria-hidden="true" />
        {{ roll.roll }}. rul {{ when }} og er klar til at blive godkendt
      </h2>
      <div class="row">
        <span>Alle kunder står på en arbejdsseddel, og alle sedler har medarbejder og dag.</span>
        <AppButton variant="outlined" :to="rollLink" class="action">Gå til {{ roll.roll }}. rul</AppButton>
      </div>
    </template>
  </section>
</template>

<style scoped>
.alert {
  display: grid;
  gap: var(--space-4);
  max-width: 540px;
  padding: var(--space-5);
  border-radius: var(--radius);
  background: var(--alert-container);
  --tone: var(--warn);
}

/* Klar: samme boks, men i Pudserens lyseblå, så den ikke råber. */
.alert.ready {
  background: var(--accent-container);
  --tone: var(--accent);
}

.title {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-base);
  font-weight: 600;
  line-height: 1.3;
  color: var(--tone);
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  font-size: var(--text-md);
}

.action {
  flex: none;
  border-color: var(--tone);
  color: var(--tone);
}

/* På en telefon står knappen under teksten. */
@media (max-width: 600px) {
  .row {
    flex-direction: column;
    align-items: flex-start;
  }
}

.action:hover {
  background: var(--on-accent-glass);
}
</style>
