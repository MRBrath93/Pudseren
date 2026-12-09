<script setup>
// Organisme: panelet "Godkend rul" (C2 i Figma). Viser de to krav, før rullet kan godkendes,
// med det, der mangler, by for by og en knap, der fører derhen (heuristisk evaluering, fund 2 og 24).
// Til sidst står de byer, der er klar, så chefen kan se, at de ikke er glemt.
// Når rullet godkendes, sendes sedlerne til medarbejdernes telefoner.
// Mangler der noget, får panelet orange kant, en gul advarsel øverst og et ikon ved hver mangel, så det
// er det, øjet falder på. Chefen ville have manglerne tydeligere med farve og ikon (brugertest, opgave 5).
import { computed } from 'vue';
import { PhCheckCircle, PhWarning, PhWarningCircle } from '@phosphor-icons/vue';
import AppButton from '../atoms/AppButton.vue';
import StatusLine from '../molecules/StatusLine.vue';
import { count } from '../../lib/months.js';

const props = defineProps({
  roll: { type: Number, required: true },
  problems: { type: Array, required: true },
  towns: { type: Array, required: true }, // alle byer i rullet, fx ['Dronninglund', 'Asaa']
  approvedAt: { type: String, default: null },
  townLink: { type: Function, required: true }, // by → adressen til byens side
  weekLink: { type: [String, Object], required: true }, // ugeoversigten for rullets første uge
  approving: { type: Boolean, default: false },
  error: { type: String, default: '' },
});
// approve: chefen trykker "Godkend og send sedler". Siden sender det til serveren.
const emit = defineEmits(['approve']);

// Byerne som en sætning, fx "Hjallerup, Klokkerholm og Asaa".
function list(names) {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} og ${names.at(-1)}`;
}

// Problemerne delt i to: kunder uden seddel (én linje pr. by) og sedler uden medarbejder og dag,
// lagt sammen pr. by, fx "2 arbejdssedler i Dronninglund".
const split = computed(() => {
  const unplaced = [];
  const byTown = new Map();
  for (const p of props.problems) {
    // Det mest sandsynlige først: kunder uden seddel.
    if (p.type === 'uden_seddel') unplaced.push(p);
    else byTown.set(p.town, (byTown.get(p.town) ?? 0) + 1);
  }
  const unassigned = [];
  for (const [town, sheets] of byTown) unassigned.push({ town, sheets });
  return { unplaced, unassigned };
});
// Kunder uden seddel og sedler uden medarbejder og dag, hver for sig.
const unplaced = computed(() => split.value.unplaced);
const unassigned = computed(() => split.value.unassigned);

// Byer uden problemer.
const readyTowns = computed(() => {
  const withProblems = new Set();
  for (const p of props.problems) withProblems.add(p.town);
  const result = [];
  for (const t of props.towns) {
    if (!withProblems.has(t)) result.push(t);
  }
  return result;
});
// Antal krav, der ikke er opfyldt. Det er det, chefen skal gøre noget ved.
const missing = computed(() => (unplaced.value.length ? 1 : 0) + (unassigned.value.length ? 1 : 0));
</script>

<template>
  <aside class="panel" :class="{ todo: !approvedAt && missing, ready: !approvedAt && !missing }" aria-labelledby="approve-title">
    <h2 id="approve-title">Godkend {{ roll }}. rul</h2>

    <p v-if="!approvedAt && missing" class="alert" role="status">
      <PhWarning weight="fill" :size="22" aria-hidden="true" />
      Mangler {{ count(missing, 'ting', 'ting') }}, før rullet kan godkendes
    </p>
    <p v-else-if="!approvedAt" class="alert ok" role="status">
      <PhCheckCircle weight="fill" :size="22" aria-hidden="true" />
      Klar til at blive godkendt
    </p>

    <StatusLine v-if="approvedAt">Godkendt. Sedlerne er sendt til medarbejdernes telefoner.</StatusLine>

    <template v-else>
      <p class="muted small intro">
        Når rullet godkendes, sendes alle arbejdssedler til medarbejdernes telefoner. Det kan først ske,
        når alle kunder står på en arbejdsseddel, og alle sedler har medarbejder og dag.
      </p>

      <ol class="checklist">
        <li>
          <StatusLine :tone="unplaced.length ? 'warn' : 'ok'"><strong>Alle kunder på en arbejdsseddel</strong></StatusLine>
          <div v-for="p in unplaced" :key="p.town" class="issue">
            <PhWarningCircle weight="fill" :size="20" class="icon" aria-hidden="true" />
            <span class="warn-text">{{ count(p.count, 'kunde', 'kunder') }} i {{ p.town }} mangler en arbejdsseddel</span>
            <RouterLink :to="townLink(p.town)">Gå til {{ p.town }}</RouterLink>
          </div>
        </li>
        <li>
          <StatusLine :tone="unassigned.length ? 'warn' : 'ok'"><strong>Alle arbejdssedler har medarbejder og dag</strong></StatusLine>
          <div v-if="unassigned.length" class="issue">
            <PhWarningCircle weight="fill" :size="20" class="icon" aria-hidden="true" />
            <span class="warn-text">
              <template v-for="(u, i) in unassigned" :key="u.town">
                {{ i ? ' · ' : '' }}{{ count(u.sheets, 'arbejdsseddel', 'arbejdssedler') }} i {{ u.town }}
              </template>
              mangler medarbejder og dag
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

      <AppButton size="large" class="approve" :disabled="problems.length > 0 || approving" @click="emit('approve')">
        {{ approving ? 'Godkender …' : 'Godkend og send sedler' }}
      </AppButton>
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

/* Mangler noget: orange kant og skygge, så panelet vejer mere end bunkerne. */
.panel.todo {
  border: 2px solid var(--warn-bright);
  box-shadow: var(--shadow-menu);
}

/* Alt er klar: grøn kant, så det er tydeligt, at næste skridt er at godkende. */
.panel.ready {
  border: 2px solid var(--done);
}

.alert {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  background: var(--alert-container);
  color: var(--warn-strong);
  font-weight: 700;
}

.alert.ok {
  background: var(--done-container);
  color: var(--done-strong);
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

.issue {
  display: grid;
  grid-template-columns: auto 1fr;
  column-gap: var(--space-2);
  row-gap: 2px;
  margin-top: var(--space-2);
  padding: var(--space-3);
  border-radius: var(--radius-md);
  background: var(--warn-container);
  font-size: var(--text-md);
}

.issue .icon {
  grid-row: span 2;
  color: var(--warn-bright);
}

.issue a {
  justify-self: start;
  color: var(--accent);
  font-weight: 600;
  text-underline-offset: 2px;
}

.detail {
  display: grid;
  gap: 2px;
  margin: var(--space-1) 0 0 var(--space-4);
  font-size: var(--text-md);
}

.warn-text {
  color: var(--warn-strong);
  font-weight: 600;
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
