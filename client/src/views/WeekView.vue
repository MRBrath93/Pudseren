<script setup>
// Side: Ugeoversigt (C10 i Figma). Viser kun det, chefen selv har tildelt: systemet foreslår ikke dage.
// Sedler uden medarbejder og dag står under "Ikke tildelt". Chefen trækker dem hen på en medarbejder
// og en dag, eller trykker på dem og tildeler dem i byen. Sedler i skemaet kan også trækkes til en anden dag.
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { addDays, capitalize, dateParts, dayRange, mondayOf, monthName, periodQuery, todayIso, weekNumber } from '../lib/months.js';
import BreadCrumbs from '../components/molecules/BreadCrumbs.vue';
import DaySheet from '../components/molecules/DaySheet.vue';
import PageBanner from '../components/organisms/PageBanner.vue';
import WeekGrid from '../components/organisms/WeekGrid.vue';

const route = useRoute();
const router = useRouter();
const today = todayIso();

// Ugen starter altid om mandagen. Står der ingen uge i adressen, vises denne uge.
const from = computed(() => mondayOf(route.query.from || today));
const data = ref(null); // ugen fra serveren
const error = ref('');
const busy = ref(false); // true, mens en ændring gemmes

// Henter ugen fra mandag med medarbejderne og sedlerne, også dem, der mangler medarbejder og dag.
async function load() {
  error.value = '';
  try {
    data.value = await api.get(`/rolls/week?from=${from.value}`);
  } catch (e) {
    error.value = e.message;
  }
}
// Hent ugen, når siden åbnes, og igen, når chefen skifter uge.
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
  const { year, month } = dateParts(from.value);
  return [{ label: capitalize(monthName(month)), to: `/rul?${periodQuery({ year, month })}` }, { label: 'Ugeoversigt' }];
});

// Pilene i toppen skifter uge. Ugen står i adressen, så siden kan genindlæses.
function goWeek(step) {
  router.push({ path: '/uge', query: { from: addDays(from.value, step * 7) } });
}

// Måneden, sedlen hører til: dagen, den har nu, eller den måned, den mangler dag i.
function sheetMonth(sheet) {
  return sheet.work_date ? dateParts(sheet.work_date) : { year: sheet.year, month: sheet.month };
}

// Byens side i den måned, sedlen hører til.
function sheetLink(sheet) {
  const { year, month } = sheetMonth(sheet);
  return `/rul/${sheet.roll}/${encodeURIComponent(sheet.town)}?${periodQuery({ year, month })}`;
}

// Navnet på medarbejderen, der havde sedlen sidst. Tom, hvis ingen har haft den.
function workerName(id) {
  return data.value.workers.find((w) => w.id === id)?.name ?? '';
}

// ════════ Træk en seddel hen på en medarbejder og en dag ════════
const dragged = ref(null); // sedlen, chefen trækker lige nu

// Chefen har trukket en seddel hen på en medarbejder og en dag. Slippes den samme sted som før, sker der intet.
async function assignTo(workerId, date) {
  const sheet = dragged.value;
  dragged.value = null;
  if (!sheet || (sheet.worker_id === workerId && sheet.work_date === date)) return;
  const { year, month } = sheetMonth(sheet);
  // Sedlen lægges sidst på dagen. Rækkefølgen kan rettes bagefter med pilene.
  let dayOrder = 1;
  for (const s of data.value.sheets) {
    if (s.worker_id === workerId && s.work_date === date) dayOrder += 1;
  }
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
    <PageBanner :title="`Uge ${weekNumber(from)}`">
      <template #crumbs><BreadCrumbs :items="crumbs" /></template>
      {{ range }} · kun det, du selv har tildelt. Systemet foreslår ikke dage.
      <template #actions>
        <button type="button" @click="goWeek(-1)">‹ Uge {{ weekNumber(addDays(from, -7)) }}</button>
        <button type="button" @click="goWeek(1)">Uge {{ weekNumber(addDays(from, 7)) }} ›</button>
      </template>
    </PageBanner>

    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <WeekGrid
      v-if="data"
      :days="data.days"
      :workers="data.workers"
      :sheets="data.sheets"
      :today="today"
      :sheet-link="sheetLink"
      can-move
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
            :draggable="!busy"
            @dragstart="dragged = s"
            @dragend="dragged = null"
          />
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.small {
  font-size: var(--text-sm);
}

/* Klassen hedder ikke "unassigned", fordi DaySheet selv har en klasse med det navn,
   og stilen herfra ville så også ramme DaySheet. */
.unassigned-list {
  margin-top: 40px;
}

.unassigned-list h2 {
  font-size: var(--text-lg);
  font-weight: 600;
}

.unassigned-list p {
  margin: var(--space-1) 0 var(--space-4);
}

.unassigned-list ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
