<script setup>
// Side: Ét rul (C2 i Figma). Byerne som bunker, delt op efter postnummer, og et panel med det,
// der mangler, før rullet kan godkendes. Hvert problem har sin egen knap, der fører derhen.
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../api.js';
import { useAuth } from '../composables/useAuth.js';
import { count, dayRange, monthName, periodFrom, periodQuery } from '../lib/months.js';
import BreadCrumbs from '../components/molecules/BreadCrumbs.vue';
import PileCard from '../components/organisms/PileCard.vue';
import CountProgress from '../components/molecules/CountProgress.vue';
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
  { label: `Rul ${roll.value}.` },
]);

function townLink(town) {
  return `/rul/${roll.value}/${encodeURIComponent(town)}?${periodQuery(period.value)}`;
}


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
                  <CountProgress :total="t.customers" :placed="t.placed" />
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

        <ApprovePanel
          :roll="roll"
          :problems="data.problems"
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

.small {
  font-size: 0.85rem;
}

@media (max-width: 1000px) {
  .layout {
    grid-template-columns: 1fr;
  }
}
</style>
