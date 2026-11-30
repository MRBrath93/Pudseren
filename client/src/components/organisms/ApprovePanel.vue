<script setup>
// Organisme: panelet "Godkend rul" (C2 i Figma). Viser det, der mangler, før rullet kan godkendes,
// med en knap ved hvert problem, der fører derhen (heuristisk evaluering, fund 2 og 24).
// Når rullet godkendes, sendes sedlerne til medarbejdernes telefoner.
import { computed } from 'vue';
import StatusLine from '../molecules/StatusLine.vue';
import { count } from '../../lib/months.js';
import { problemAction, problemText } from '../../lib/problems.js';

const props = defineProps({
  roll: { type: Number, required: true },
  problems: { type: Array, required: true },
  approvedAt: { type: String, default: null },
  townLink: { type: Function, required: true }, // by → adressen til byens side
  canApprove: { type: Boolean, default: true },
  approving: { type: Boolean, default: false },
  error: { type: String, default: '' },
});
const emit = defineEmits(['approve']);

const unplaced = computed(() => props.problems.filter((p) => p.type === 'uden_seddel'));
const unassigned = computed(() => props.problems.filter((p) => p.type === 'mangler_tildeling'));

// De to krav, der skal være opfyldt. Hvert krav har sine problemer under sig.
const checks = computed(() => [
  { title: 'Alle kunder på en arbejdsseddel', problems: unplaced.value },
  { title: 'Alle sedler har medarbejder og dag', problems: unassigned.value },
]);
</script>

<template>
  <aside class="card panel" aria-labelledby="approve-title">
    <h2 id="approve-title">Godkend rul {{ roll }}.</h2>

    <StatusLine v-if="approvedAt">Godkendt. Sedlerne er sendt til medarbejdernes telefoner.</StatusLine>

    <template v-else>
      <p class="muted small">
        Når rullet godkendes, sendes alle arbejdssedler til medarbejdernes telefoner. Det kan først ske,
        når alle kunder står på en arbejdsseddel, og alle sedler har medarbejder og dag.
      </p>

      <ol class="checklist">
        <li v-for="check in checks" :key="check.title">
          <StatusLine :tone="check.problems.length ? 'warn' : 'ok'"><strong>{{ check.title }}</strong></StatusLine>
          <div v-for="(problem, i) in check.problems" :key="i" class="problem">
            <span>{{ problemText(problem) }}</span>
            <RouterLink :to="townLink(problem.town)">{{ problemAction(problem) }}</RouterLink>
          </div>
        </li>
      </ol>

      <p v-if="!canApprove" class="muted small">Demobrugeren kan ikke godkende rul.</p>
      <button
        v-else
        class="btn btn-primary btn-large approve"
        type="button"
        :disabled="problems.length > 0 || approving"
        @click="emit('approve')"
      >
        {{ approving ? 'Godkender …' : 'Godkend og send sedler' }}
      </button>
      <p v-if="problems.length" class="muted small center">Mangler {{ count(problems.length, 'ting', 'ting') }}, før rullet kan godkendes.</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
    </template>
  </aside>
</template>

<style scoped>
.panel {
  position: sticky;
  top: 24px;
  padding: 24px;
}

h2 {
  font-size: 1.125rem;
  margin-bottom: 16px;
}

.small {
  font-size: 0.85rem;
}

.checklist {
  display: grid;
  gap: 16px;
  margin: 20px 0;
  padding: 16px 0 0;
  border-top: 1px solid var(--line);
  list-style: none;
}

.problem {
  display: grid;
  gap: 2px;
  margin: 6px 0 0 16px;
  font-size: 0.85rem;
  color: #8a3d06;
}

.problem a {
  color: var(--accent);
  font-weight: 600;
}

.approve {
  width: 100%;
}

.center {
  text-align: center;
}

@media (max-width: 1000px) {
  .panel {
    position: static;
  }
}
</style>
