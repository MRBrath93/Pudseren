<script setup>
// Side: Rul i måneden (C1 i Figma). Hvert rul er en bunke, og det, der mangler, står på bunken.
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import { api } from '../api.js';
import { useAuth } from '../composables/useAuth.js';
import { count, dayRange, monthName, periodFrom, periodQuery } from '../lib/months.js';
import { problemText } from '../lib/problems.js';
import RollingNumber from '../components/atoms/RollingNumber.vue';
import PileCard from '../components/organisms/PileCard.vue';
import StatusLine from '../components/molecules/StatusLine.vue';

const route = useRoute();
const router = useRouter();
// Tallet ruller kun op lige efter login (som kodelåsen på log ind-knappen).
const intro = useAuth().takeJustLoggedIn();

const period = computed(() => periodFrom(route.query));
const rolls = ref([]);
const loading = ref(true);
const error = ref('');

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const data = await api.get(`/rolls?${periodQuery(period.value)}`);
    rolls.value = data.rolls;
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}
watch(period, load, { immediate: true });

const total = computed(() => rolls.value.reduce((sum, r) => sum + r.customers, 0));

// Forrige og næste måned. Januar → december året før og omvendt.
function goMonth(step) {
  let { year, month } = period.value;
  month += step;
  if (month === 0) { month = 12; year -= 1; }
  if (month === 13) { month = 1; year += 1; }
  router.push({ path: '/rul', query: { year, month } });
}

const STATUS = {
  faerdig: 'Færdig',
  i_gang: 'I gang',
  godkendt: 'Godkendt · sedlerne er sendt',
  klar: 'Klar til at blive godkendt',
};
</script>

<template>
  <div class="page">
    <div class="month">
      <button class="btn btn-text" type="button" aria-label="Forrige måned" @click="goMonth(-1)">
        <ChevronLeft :size="20" aria-hidden="true" />
      </button>
      <p class="muted">{{ monthName(period.month) }} {{ period.year }}</p>
      <button class="btn btn-text" type="button" aria-label="Næste måned" @click="goMonth(1)">
        <ChevronRight :size="20" aria-hidden="true" />
      </button>
    </div>

    <h1>Rul i {{ monthName(period.month) }}.</h1>

    <p v-if="loading" class="muted status">Henter rul …</p>
    <p v-else-if="error" class="error status" role="alert">{{ error }}</p>
    <p v-else-if="rolls.length === 0" class="muted status">Ingen kunder skal pudses i {{ monthName(period.month) }}.</p>

    <template v-else>
      <p class="lead">
        <span class="count" aria-hidden="true"><RollingNumber :value="total" :intro="intro" /></span>
        <span class="visually-hidden">{{ total }}</span>
        kunder skal pudses i {{ monthName(period.month) }}
      </p>

      <ul class="grid">
        <li v-for="roll in rolls" :key="roll.roll">
          <PileCard
            :to="`/rul/${roll.roll}?${periodQuery(period)}`"
            :number="`Rul ${roll.roll}.`"
            :title="dayRange(roll.from, roll.to)"
          >
            <span class="big">{{ roll.customers }}</span> kunder
            <span class="bar" aria-hidden="true">
              <span :style="{ width: `${((roll.customers - roll.unplaced) / roll.customers) * 100}%` }"></span>
            </span>
            <span class="muted small">{{ roll.customers - roll.unplaced }} af {{ roll.customers }} på arbejdssedler</span>

            <template #status>
              <StatusLine v-for="(problem, i) in roll.problems" :key="i" tone="warn">{{ problemText(problem) }}</StatusLine>
              <StatusLine v-if="!roll.problems.length">{{ STATUS[roll.status] }}</StatusLine>
              <span v-if="roll.status === 'i_gang' || roll.status === 'faerdig'" class="muted small">
                {{ count(roll.visited, 'kunde', 'kunder') }} af {{ roll.customers }} er registreret
              </span>
            </template>
          </PileCard>
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.month {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 8px;
  text-transform: capitalize;
}

.month p {
  margin: 0;
  min-width: 120px;
  text-align: center;
}

.lead {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin: 24px 0 32px;
  font-size: 1.25rem;
}

.count {
  font-size: 2.5rem;
  font-weight: 800;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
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
  font-size: 0.8rem;
}

.status {
  margin-top: 24px;
}
</style>
