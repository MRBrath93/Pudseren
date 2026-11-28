<script setup>
// Side: Ét rul (C2 i Figma). Byerne som bunker, delt op efter postnummer, og et panel med det,
// der mangler, før rullet kan godkendes. Hvert problem har sin egen knap, der fører derhen.
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../api.js';
import { useAuth } from '../composables/useAuth.js';
import { count, dayRange, monthName, periodFrom, periodQuery } from '../lib/months.js';
import { problemAction, problemText } from '../lib/problems.js';
import BreadCrumbs from '../components/molecules/BreadCrumbs.vue';
import PileCard from '../components/organisms/PileCard.vue';
import StatusLine from '../components/molecules/StatusLine.vue';

const route = useRoute();
const auth = useAuth();

const period = computed(() => periodFrom(route.query));
const roll = computed(() => Number(route.params.roll));
const data = ref(null);
const loading = ref(true);
const error = ref('');
const approving = ref(false);
const approveError = ref('');

async function load() {
  loading.value = true;
  error.value = '';
  try {
    data.value = await api.get(`/rolls/${roll.value}?${periodQuery(period.value)}`);
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}
watch([roll, period], load, { immediate: true });

const crumbs = computed(() => [
  { label: monthName(period.value.month)[0].toUpperCase() + monthName(period.value.month).slice(1), to: `/rul?${periodQuery(period.value)}` },
  { label: `Rul ${roll.value}.` },
]);

function townLink(town) {
  return `/rul/${roll.value}/${encodeURIComponent(town)}?${periodQuery(period.value)}`;
}

const unplacedProblems = computed(() => data.value?.problems.filter((p) => p.type === 'uden_seddel') ?? []);
const assignProblems = computed(() => data.value?.problems.filter((p) => p.type === 'mangler_tildeling') ?? []);

async function approve() {
  approving.value = true;
  approveError.value = '';
  try {
    await api.post(`/rolls/${roll.value}/approve?${periodQuery(period.value)}`);
    await load();
  } catch (e) {
    approveError.value = e.message;
  } finally {
    approving.value = false;
  }
}
</script>

<template>
  <div class="page">
    <BreadCrumbs :items="crumbs" />
    <h1>Rul {{ roll }}.</h1>

    <p v-if="loading && !data" class="muted">Henter rullet …</p>
    <p v-else-if="error" class="error" role="alert">{{ error }}</p>

    <template v-else-if="data">
      <p class="muted sub">
        {{ dayRange(data.from, data.to) }} · {{ count(data.customers, 'kunde', 'kunder') }} i
        {{ count(data.postal_codes.length, 'postnummer', 'postnumre') }}
      </p>

      <div class="layout">
        <div>
          <section v-for="p in data.postal_codes" :key="p.postal_code" class="postal">
            <h2>Postnummer {{ p.postal_code }} <span class="muted">· {{ p.city }}</span></h2>
            <ul class="grid">
              <li v-for="t in p.towns" :key="t.town">
                <PileCard :to="townLink(t.town)" :number="t.town" :title="`${p.postal_code} ${p.city}`">
                  <span class="big">{{ t.customers }}</span> kunder
                  <span class="bar" aria-hidden="true"><span :style="{ width: `${(t.placed / t.customers) * 100}%` }"></span></span>
                  <span class="muted small">{{ t.placed }} af {{ t.customers }} på arbejdssedler</span>
                  <template #status>
                    <StatusLine v-if="t.unplaced" tone="warn">{{ count(t.unplaced, 'kunde', 'kunder') }} mangler arbejdsseddel</StatusLine>
                    <StatusLine v-if="t.unassigned_sheets" tone="warn">
                      {{ count(t.unassigned_sheets, 'seddel', 'sedler') }} mangler medarbejder og dag
                    </StatusLine>
                    <StatusLine v-if="!t.unplaced && !t.unassigned_sheets">Alle kunder på arbejdssedler</StatusLine>
                  </template>
                </PileCard>
              </li>
            </ul>
          </section>
        </div>

        <aside class="card panel" aria-labelledby="approve-title">
          <h2 id="approve-title">Godkend rul {{ roll }}.</h2>

          <template v-if="data.approved_at">
            <StatusLine>Godkendt. Sedlerne er sendt til medarbejdernes telefoner.</StatusLine>
          </template>

          <template v-else>
            <p class="muted small">
              Når rullet godkendes, sendes alle arbejdssedler til medarbejdernes telefoner. Det kan først ske,
              når alle kunder står på en arbejdsseddel, og alle sedler har medarbejder og dag.
            </p>

            <ol class="checklist">
              <li>
                <StatusLine :tone="unplacedProblems.length ? 'warn' : 'ok'"><strong>Alle kunder på en arbejdsseddel</strong></StatusLine>
                <div v-for="(problem, i) in unplacedProblems" :key="i" class="problem">
                  <span>{{ problemText(problem) }}</span>
                  <RouterLink :to="townLink(problem.town)">{{ problemAction(problem) }}</RouterLink>
                </div>
              </li>
              <li>
                <StatusLine :tone="assignProblems.length ? 'warn' : 'ok'"><strong>Alle sedler har medarbejder og dag</strong></StatusLine>
                <div v-for="(problem, i) in assignProblems" :key="i" class="problem">
                  <span>{{ problemText(problem) }}</span>
                  <RouterLink :to="townLink(problem.town)">{{ problemAction(problem) }}</RouterLink>
                </div>
              </li>
            </ol>

            <p v-if="auth.isDemo.value" class="muted small">Demobrugeren kan ikke godkende rul.</p>
            <button
              v-else
              class="btn btn-primary btn-large approve"
              type="button"
              :disabled="data.problems.length > 0 || approving"
              @click="approve"
            >
              {{ approving ? 'Godkender …' : 'Godkend og send sedler' }}
            </button>
            <p v-if="data.problems.length" class="muted small center">
              Mangler {{ count(data.problems.length, 'ting', 'ting') }}, før rullet kan godkendes.
            </p>
            <p v-if="approveError" class="error" role="alert">{{ approveError }}</p>
          </template>
        </aside>
      </div>
    </template>
  </div>
</template>

<style scoped>
.sub {
  margin: 8px 0 32px;
}

.layout {
  display: grid;
  grid-template-columns: 1fr 340px;
  gap: 32px;
  align-items: start;
}

.postal + .postal {
  margin-top: 40px;
}

h2 {
  font-size: 1.125rem;
  margin-bottom: 16px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 24px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.big {
  font-size: 1.75rem;
  font-weight: 800;
}

.bar {
  display: block;
  height: 6px;
  margin: 12px 0 6px;
  border-radius: 3px;
  background: #e8b48e;
  overflow: hidden;
}

.bar span {
  display: block;
  height: 100%;
  background: var(--accent);
}

.small {
  font-size: 0.85rem;
}

.panel {
  position: sticky;
  top: 24px;
  padding: 24px;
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
  .layout {
    grid-template-columns: 1fr;
  }

  .panel {
    position: static;
  }
}
</style>
