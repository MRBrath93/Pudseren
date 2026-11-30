<script setup>
// Side: Ugeoversigt (C10 i Figma). Viser kun det, chefen selv har tildelt: systemet foreslår ikke dage.
// Sedler uden medarbejder og dag står under "Ikke tildelt". Chefen trækker dem hen på en medarbejder
// og en dag, eller trykker på dem og tildeler dem i byen. Sedler i skemaet kan også trækkes til en anden dag.
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { useAuth } from '../composables/useAuth.js';
import { addDays, capitalize, dayRange, mondayOf, monthName, periodQuery, todayIso, weekNumber } from '../lib/months.js';
import BreadCrumbs from '../components/molecules/BreadCrumbs.vue';
import DaySheet from '../components/molecules/DaySheet.vue';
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

// "23.–27. november" (mandag til fredag) og brødkrummen tilbage til rullene i ugens måned.
// Går ugen hen over et månedsskifte, står begge måneder med: "30. november – 4. december".
const range = computed(() => {
  const to = addDays(from.value, 4);
  if (from.value.slice(5, 7) === to.slice(5, 7)) return dayRange(from.value, to);
  const day = (iso) => `${Number(iso.slice(8))}. ${monthName(Number(iso.slice(5, 7)))}`;
  return `${day(from.value)} – ${day(to)}`;
});
const crumbs = computed(() => {
  const [year, month] = from.value.split('-').map(Number);
  return [{ label: capitalize(monthName(month)), to: `/rul?${periodQuery({ year, month })}` }, { label: 'Ugeoversigt' }];
});

function goWeek(step) {
  router.push({ path: '/uge', query: { from: addDays(from.value, step * 7) } });
}

// Byens side i den måned, sedlen hører til.
function sheetLink(sheet) {
  const [year, month] = sheet.work_date ? sheet.work_date.split('-').map(Number) : [sheet.year, sheet.month];
  return `/rul/${sheet.roll}/${encodeURIComponent(sheet.town)}?${periodQuery({ year, month })}`;
}

// Navnet på medarbejderen, der havde sedlen sidst. Tom, hvis ingen har haft den.
function workerName(id) {
  return data.value.workers.find((w) => w.id === id)?.name ?? '';
}

// ════════ Træk en seddel hen på en medarbejder og en dag ════════
const dragged = ref(null);

async function assignTo(workerId, date) {
  const sheet = dragged.value;
  dragged.value = null;
  if (!sheet || (sheet.worker_id === workerId && sheet.work_date === date)) return;
  // Måneden, sedlen hører til: dagen, den har nu, eller den måned, den mangler dag i.
  const [year, month] = sheet.work_date ? sheet.work_date.split('-').map(Number) : [sheet.year, sheet.month];
  // Sedlen lægges sidst på dagen. Rækkefølgen kan rettes bagefter med pilene.
  const dayOrder = data.value.sheets.filter((s) => s.worker_id === workerId && s.work_date === date).length + 1;
  busy.value = true;
  error.value = '';
  try {
    await api.put(`/rolls/${sheet.roll}/sheets/${sheet.sheet_id}/assignment?${periodQuery({ year, month })}`, {
      worker_id: workerId,
      work_date: date,
      day_order: dayOrder,
    });
    await load();
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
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
  <div class="page">
    <!-- Blå top som på Kunder-siden (C10 i Figma). -->
    <header class="top">
      <div>
        <BreadCrumbs :items="crumbs" class="crumbs" />
        <h1>Uge {{ weekNumber(from) }}</h1>
        <p class="sub">
          {{ range }} · kun det, du selv har tildelt. Systemet foreslår ikke dage.
        </p>
      </div>
      <nav class="weeks" aria-label="Skift uge">
        <button type="button" @click="goWeek(-1)">‹ Uge {{ weekNumber(addDays(from, -7)) }}</button>
        <button type="button" @click="goWeek(1)">Uge {{ weekNumber(addDays(from, 7)) }} ›</button>
      </nav>
    </header>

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
      :dragging="Boolean(dragged)"
      :suggested-worker-id="dragged?.suggested_worker_id ?? null"
      @reorder="reorder"
      @drag="(sheet) => (dragged = sheet)"
      @drop="assignTo"
    />

    <section v-if="data?.unassigned.length" class="unassigned-list" aria-labelledby="unassigned-title">
      <h2 id="unassigned-title">Ikke tildelt · {{ data.unassigned.length }}</h2>
      <p class="muted small">Træk en seddel over på en medarbejder og en dag. Du kan også trykke på den og tildele den i byen.</p>
      <ul>
        <li v-for="s in data.unassigned" :key="s.sheet_id">
          <DaySheet
            :sheet="s"
            :to="sheetLink(s)"
            unassigned
            :suggested="workerName(s.suggested_worker_id)"
            :draggable="!auth.isDemo.value && !busy"
            @dragstart="dragged = s"
            @dragend="dragged = null"
          />
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin: -16px -24px 32px;
  padding: 28px 32px;
  border-radius: 24px;
  background: #124b64;
  background: linear-gradient(135deg in oklch, #246582, #013346);
  color: #fff;
}

.top h1 {
  font-size: clamp(2.5rem, 4vw, 3rem);
  letter-spacing: -0.02em;
}

.crumbs {
  margin-bottom: 8px;
}

.crumbs :deep(a),
.crumbs :deep(span) {
  color: rgb(255 255 255 / 0.8);
}

.crumbs :deep([aria-current]) {
  color: #fff;
  font-weight: 600;
}

.sub {
  margin: 8px 0 0;
  color: rgb(255 255 255 / 0.8);
}

.weeks {
  display: flex;
  gap: 8px;
}

.weeks button {
  min-height: 44px;
  padding: 0 12px;
  border: 0;
  border-radius: 999px;
  background: none;
  color: #fff;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.weeks button:hover {
  background: rgb(255 255 255 / 0.15);
}

.small {
  font-size: 0.8rem;
}

/* Ikke "unassigned": den klasse har DaySheet selv, og scoped CSS herfra ville ramme dens yderste element. */
.unassigned-list {
  margin-top: 40px;
}

.unassigned-list h2 {
  font-size: 1.125rem;
  font-weight: 600;
}

.unassigned-list p {
  margin: 4px 0 16px;
}

.unassigned-list ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
