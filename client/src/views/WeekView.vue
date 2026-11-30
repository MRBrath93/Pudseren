<script setup>
// Side: Ugeoversigt (C10 i Figma). Viser kun det, chefen selv har tildelt: systemet foreslår ikke dage.
// Sedler uden medarbejder og dag står under "Ikke tildelt" med et link til byen, hvor de kan tildeles.
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { useAuth } from '../composables/useAuth.js';
import { addDays, mondayOf, periodQuery, todayIso, weekNumber } from '../lib/months.js';
import PeriodNav from '../components/molecules/PeriodNav.vue';
import WeekGrid from '../components/organisms/WeekGrid.vue';

const route = useRoute();
const router = useRouter();
const auth = useAuth();
const today = todayIso();

const from = computed(() => mondayOf(route.query.from || today));
const data = ref(null);
const error = ref('');
const busy = ref(false);

async function load() {
  error.value = '';
  try {
    data.value = await api.get(`/rolls/week?from=${from.value}`);
  } catch (e) {
    error.value = e.message;
  }
}
watch(from, load, { immediate: true });

function goWeek(step) {
  router.push({ path: '/uge', query: { from: addDays(from.value, step * 7) } });
}

// Byens side i den måned, sedlen hører til.
function sheetLink(sheet) {
  const [year, month] = sheet.work_date ? sheet.work_date.split('-').map(Number) : [sheet.year, sheet.month];
  return `/rul/${sheet.roll}/${encodeURIComponent(sheet.town)}?${periodQuery({ year, month })}`;
}

// Rækkefølgen på en dag er den, medarbejderen ser på telefonen.
async function reorder(date, ids) {
  busy.value = true;
  try {
    await api.put(`/rolls/days/${date}/order`, { assignment_ids: ids });
    await load();
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="page wide">
    <PeriodNav :label="`Uge ${weekNumber(from)}`" unit="uge" @step="goWeek" />
    <h1>Ugeoversigt.</h1>
    <p class="muted sub">
      Kun det, du selv har tildelt. Systemet foreslår ikke dage. Rækkefølgen på en dag er den, medarbejderen ser på telefonen.
    </p>

    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <WeekGrid
      v-if="data"
      :days="data.days"
      :workers="data.workers"
      :sheets="data.sheets"
      :today="today"
      :sheet-link="sheetLink"
      :can-move="!auth.isDemo.value"
      :busy="busy"
      @reorder="reorder"
    />

    <section v-if="data?.unassigned.length" class="unassigned" aria-labelledby="unassigned-title">
      <h2 id="unassigned-title">Ikke tildelt · {{ data.unassigned.length }}</h2>
      <p class="muted small">Sedler, der mangler medarbejder og dag. Tryk for at tildele dem.</p>
      <ul>
        <li v-for="s in data.unassigned" :key="s.sheet_id">
          <RouterLink :to="sheetLink(s)">{{ s.name }}</RouterLink>
          <span class="muted small">Rul {{ s.roll }}. · {{ s.customers }} kunder</span>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.wide {
  max-width: 1300px;
}

.sub {
  margin: 8px 0 32px;
  max-width: 640px;
}

.small {
  font-size: 0.8rem;
}

.unassigned {
  margin-top: 32px;
  padding: 20px;
  border-radius: var(--radius);
  background: #fdf0e6;
}

.unassigned h2 {
  font-size: 1.125rem;
  color: #8a3d06;
}

.unassigned ul {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
}

.unassigned li {
  display: grid;
  padding: 10px 14px;
  border-radius: 12px;
  background: var(--surface);
}

.unassigned a {
  font-weight: 700;
  color: var(--accent);
}
</style>
