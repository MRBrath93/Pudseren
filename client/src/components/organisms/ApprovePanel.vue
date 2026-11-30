<script setup>
// Organisme: panelet "Godkend rul" (C2 i Figma). Viser de to krav, før rullet kan godkendes,
// med det, der mangler, by for by og en knap, der fører derhen (heuristisk evaluering, fund 2 og 24).
// Til sidst står de byer, der er klar, så chefen kan se, at de ikke er glemt.
// Når rullet godkendes, sendes sedlerne til medarbejdernes telefoner.
import { computed } from 'vue';
import StatusLine from '../molecules/StatusLine.vue';
import { count } from '../../lib/months.js';

const props = defineProps({
  roll: { type: Number, required: true },
  problems: { type: Array, required: true },
  towns: { type: Array, required: true }, // alle byer i rullet, fx ['Dronninglund', 'Asaa']
  approvedAt: { type: String, default: null },
  townLink: { type: Function, required: true }, // by → adressen til byens side
  weekLink: { type: [String, Object], required: true }, // ugeoversigten for rullets første uge
  canApprove: { type: Boolean, default: true },
  approving: { type: Boolean, default: false },
  error: { type: String, default: '' },
});
const emit = defineEmits(['approve']);

// "Hjallerup, Klokkerholm og Asaa"
function list(names) {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} og ${names.at(-1)}`;
}

// Kunder uden seddel: én linje pr. by.
const unplaced = computed(() => props.problems.filter((p) => p.type === 'uden_seddel'));

// Sedler uden medarbejder og dag, lagt sammen pr. by: "2 sedler i Dronninglund mangler".
const unassigned = computed(() => {
  const byTown = new Map();
  for (const p of props.problems.filter((p) => p.type === 'mangler_tildeling')) {
    byTown.set(p.town, (byTown.get(p.town) ?? 0) + 1);
  }
  return [...byTown].map(([town, sheets]) => ({ town, sheets }));
});

const readyTowns = computed(() => props.towns.filter((t) => !props.problems.some((p) => p.town === t)));
// Antal krav, der ikke er opfyldt. Det er det, chefen skal gøre noget ved.
const missing = computed(() => (unplaced.value.length ? 1 : 0) + (unassigned.value.length ? 1 : 0));
</script>

<template>
  <aside class="panel" aria-labelledby="approve-title">
    <h2 id="approve-title">Godkend {{ roll }}. rul</h2>

    <StatusLine v-if="approvedAt">Godkendt. Sedlerne er sendt til medarbejdernes telefoner.</StatusLine>

    <template v-else>
      <p class="muted small intro">
        Når rullet godkendes, sendes alle arbejdssedler til medarbejdernes telefoner. Det kan først ske,
        når alle kunder står på en arbejdsseddel, og alle sedler har medarbejder og dag.
      </p>

      <ol class="checklist">
        <li>
          <StatusLine :tone="unplaced.length ? 'warn' : 'ok'"><strong>Alle kunder på en arbejdsseddel</strong></StatusLine>
          <div v-for="p in unplaced" :key="p.town" class="detail">
            <span class="warn-text">{{ count(p.count, 'kunde', 'kunder') }} i {{ p.town }} mangler</span>
            <RouterLink :to="townLink(p.town)">Gå til {{ p.town }}</RouterLink>
          </div>
        </li>
        <li>
          <StatusLine :tone="unassigned.length ? 'warn' : 'ok'"><strong>Alle sedler har medarbejder og dag</strong></StatusLine>
          <div v-if="unassigned.length" class="detail">
            <span v-for="u in unassigned" :key="u.town" class="warn-text">
              {{ count(u.sheets, 'seddel', 'sedler') }} i {{ u.town }} mangler
            </span>
            <RouterLink :to="weekLink">Fordel i ugeoversigten</RouterLink>
          </div>
        </li>
        <li v-if="readyTowns.length">
          <StatusLine><strong>Byer klar</strong></StatusLine>
          <div class="detail">
            <span class="muted">{{ list(readyTowns) }} er klar</span>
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
      <p v-if="missing" class="muted small center">Mangler {{ count(missing, 'ting', 'ting') }}, før rullet kan godkendes.</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
    </template>
  </aside>
</template>

<style scoped>
.panel {
  position: sticky;
  top: 24px;
  display: grid;
  gap: var(--space-4);
  padding: var(--space-6);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--surface);
}

h2 {
  font-size: var(--text-xl);
  font-weight: 600;
}

.intro {
  margin: 0;
}

.small {
  font-size: var(--text-md);
}

.checklist {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
}

.checklist li {
  padding: var(--space-4) 0;
  border-top: 1px solid var(--line);
}

.detail {
  display: grid;
  gap: 2px;
  margin: var(--space-1) 0 0 var(--space-4);
  font-size: var(--text-md);
}

.warn-text {
  color: var(--warn);
}

.detail a {
  justify-self: start;
  color: var(--accent);
  font-weight: 600;
  text-underline-offset: 2px;
}

/* Grå og flad, når den ikke kan trykkes, så den ikke ligner en knap, der virker. */
.approve {
  width: 100%;
}

.approve:disabled {
  border-color: var(--soft);
  background: var(--soft);
  color: var(--ink-2);
  opacity: 1;
}

.center {
  margin: 0;
  text-align: center;
}

@media (max-width: 1000px) {
  .panel {
    position: static;
  }
}
</style>
