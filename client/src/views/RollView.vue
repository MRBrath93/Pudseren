<script setup>
// Side: Ét rul (C2 i Figma). Byerne som bunker og et panel med det, der mangler, før rullet kan
// godkendes. Hvert problem har sin egen knap, der fører derhen.
// Mockuppen har en bunke pr. postnummer og en side mere (C3). Her er der en bunke pr. by, fordi
// chefen laver sedlerne by for by. Det sparer et klik. Postnummeret står på bunken.
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../api.js';
import { useAuth } from '../composables/useAuth.js';
import { count, dayRange, mondayOf, monthName, periodFrom, periodQuery } from '../lib/months.js';
import BreadCrumbs from '../components/molecules/BreadCrumbs.vue';
import PileCard from '../components/organisms/PileCard.vue';
import RollProgress from '../components/molecules/RollProgress.vue';
import StatusLine from '../components/molecules/StatusLine.vue';
import ApprovePanel from '../components/organisms/ApprovePanel.vue';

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
  { label: `${roll.value}. rul` },
]);

function townLink(town) {
  return `/rul/${roll.value}/${encodeURIComponent(town)}?${periodQuery(period.value)}`;
}

// Alle byer i rullet på én liste, med postnummeret med på hver by.
const towns = computed(() => {
  const result = [];
  for (const p of data.value?.postal_codes ?? []) {
    for (const t of p.towns) result.push({ ...t, postal_code: p.postal_code, city: p.city });
  }
  return result;
});
const townNames = computed(() => {
  const names = [];
  for (const t of towns.value) names.push(t.town);
  return names;
});
// Ugeoversigten for rullets første uge.
const weekLink = computed(() => ({ path: '/uge', query: { from: mondayOf(data.value.from) } }));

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
    <h1>{{ roll }}. rul</h1>

    <p v-if="loading && !data" class="muted">Henter rullet …</p>
    <p v-else-if="error" class="error" role="alert">{{ error }}</p>

    <template v-else-if="data">
      <p class="muted sub">
        {{ dayRange(data.from, data.to) }} · {{ count(data.customers, 'kunde', 'kunder') }} i {{ count(towns.length, 'by', 'byer') }}
      </p>

      <div class="layout">
        <div>
          <ul class="grid">
            <li v-for="t in towns" :key="t.town">
              <PileCard :to="townLink(t.town)" :number="t.town" :title="`${t.postal_code} ${t.city}`">
                <RollProgress
                  :total="t.customers"
                  :label="count(t.sheets, 'arbejdsseddel', 'arbejdssedler')"
                  :value="t.placed"
                />
                <template #status>
                  <StatusLine v-if="t.unplaced" tone="warn">{{ count(t.unplaced, 'kunde', 'kunder') }} mangler arbejdsseddel</StatusLine>
                  <StatusLine v-if="t.unassigned_sheets" tone="warn">
                    {{ count(t.unassigned_sheets, 'arbejdsseddel', 'arbejdssedler') }} mangler medarbejder og dag
                  </StatusLine>
                  <StatusLine v-if="!t.unplaced && !t.unassigned_sheets">Alle kunder på arbejdssedler</StatusLine>
                </template>
              </PileCard>
            </li>
          </ul>
          <p class="muted small note">Kun byer med kunder i dette rul vises.</p>
        </div>

        <ApprovePanel
          :roll="roll"
          :problems="data.problems"
          :towns="townNames"
          :week-link="weekLink"
          :approved-at="data.approved_at"
          :town-link="townLink"
          :can-approve="!auth.isDemo.value"
          :approving="approving"
          :error="approveError"
          @approve="approve"
        />
      </div>
    </template>
  </div>
</template>

<style scoped>
.sub {
  margin: var(--space-2) 0 40px;
}

/* Bunkerne til venstre og panelet til højre med god luft imellem, som i mockuppen. */
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 380px;
  gap: var(--space-16);
  align-items: start;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: var(--space-6);
  margin: 0;
  padding: 0;
  list-style: none;
}

.small {
  font-size: var(--text-md);
}

.note {
  margin-top: var(--space-8);
}

@media (max-width: 1000px) {
  .layout {
    grid-template-columns: 1fr;
  }
}
</style>
