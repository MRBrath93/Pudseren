<script setup>
// Side: Ugeoversigt (C10 i Figma). Medarbejderne som rækker og dagene som kolonner, ligesom chefen
// fordeler arbejdet i dag. Viser kun det, chefen selv har tildelt: systemet foreslår ikke dage.
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight } from '@lucide/vue';
import { api } from '../api.js';
import { useAuth } from '../composables/useAuth.js';
import { addDays, mondayOf, periodQuery, todayIso, weekNumber } from '../lib/months.js';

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

// "2026-11-23" → "Man. 23."
function dayLabel(iso) {
  const d = new Date(`${iso}T12:00:00`);
  const weekday = d.toLocaleDateString('da-DK', { weekday: 'short' });
  return `${weekday[0].toUpperCase()}${weekday.slice(1)} ${d.getDate()}.`;
}

// Sedlerne for en medarbejder på en dag i den rækkefølge, chefen har valgt.
function cell(workerId, day) {
  return data.value.sheets.filter((s) => s.worker_id === workerId && s.work_date === day);
}

// Status som tekst og ikon, så farven ikke er det eneste tegn (fund 32).
function status(sheet) {
  if (!sheet.approved) return { text: 'Ikke godkendt', tone: 'muted' };
  if (sheet.visited === sheet.customers) return { text: 'Pudset', tone: 'done' };
  if (sheet.visited > 0) return { text: `${sheet.visited} af ${sheet.customers}`, tone: 'busy' };
  return { text: 'Ikke startet', tone: 'todo' };
}

function townLink(sheet, year, month) {
  const [y, m] = (sheet.work_date ?? `${year}-${String(month).padStart(2, '0')}`).split('-').map(Number);
  return `/rul/${sheet.roll}/${encodeURIComponent(sheet.town)}?${periodQuery({ year: y, month: m })}`;
}

// Flyt en seddel én plads op eller ned på dagen. Rækkefølgen er den, medarbejderen ser på telefonen.
async function move(list, index, step) {
  const ids = list.map((s) => s.assignment_id);
  const [id] = ids.splice(index, 1);
  ids.splice(index + step, 0, id);
  busy.value = true;
  try {
    await api.put(`/rolls/days/${list[0].work_date}/order`, { assignment_ids: ids });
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
    <div class="weeknav">
      <button class="btn btn-text" type="button" aria-label="Forrige uge" @click="goWeek(-1)"><ChevronLeft :size="20" aria-hidden="true" /></button>
      <p class="muted">Uge {{ weekNumber(from) }}</p>
      <button class="btn btn-text" type="button" aria-label="Næste uge" @click="goWeek(1)"><ChevronRight :size="20" aria-hidden="true" /></button>
    </div>
    <h1>Ugeoversigt.</h1>
    <p class="muted sub">
      Kun det, du selv har tildelt. Systemet foreslår ikke dage. Rækkefølgen på en dag er den, medarbejderen ser på telefonen.
    </p>

    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <div v-if="data" class="scroll">
      <table class="grid">
        <thead>
          <tr>
            <th scope="col"><span class="visually-hidden">Medarbejder</span></th>
            <th v-for="day in data.days" :key="day" scope="col" :class="{ today: day === today }">
              {{ dayLabel(day) }}<span v-if="day === today" class="today-tag">I dag</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="w in data.workers" :key="w.id">
            <th scope="row">{{ w.name }}</th>
            <td v-for="day in data.days" :key="day" :class="{ today: day === today }">
              <template v-for="(sheet, i) in cell(w.id, day)" :key="sheet.assignment_id">
                <div class="sheet">
                  <RouterLink :to="townLink(sheet)" class="name">{{ i + 1 }}. {{ sheet.name }}</RouterLink>
                  <span class="muted small">Rul {{ sheet.roll }}. · {{ sheet.customers }} kunder</span>
                  <span class="status" :class="status(sheet).tone">
                    <Check v-if="status(sheet).tone === 'done'" :size="14" aria-hidden="true" />{{ status(sheet).text }}
                  </span>
                  <span v-if="!auth.isDemo.value && cell(w.id, day).length > 1" class="order">
                    <button type="button" :disabled="busy || i === 0" :aria-label="`Flyt ${sheet.name} op`" @click="move(cell(w.id, day), i, -1)">
                      <ArrowUp :size="14" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      :disabled="busy || i === cell(w.id, day).length - 1"
                      :aria-label="`Flyt ${sheet.name} ned`"
                      @click="move(cell(w.id, day), i, 1)"
                    >
                      <ArrowDown :size="14" aria-hidden="true" />
                    </button>
                  </span>
                </div>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <section v-if="data?.unassigned.length" class="unassigned" aria-labelledby="unassigned-title">
      <h2 id="unassigned-title">Ikke tildelt · {{ data.unassigned.length }}</h2>
      <p class="muted small">Sedler, der mangler medarbejder og dag. Tryk for at tildele dem.</p>
      <ul>
        <li v-for="s in data.unassigned" :key="s.sheet_id">
          <RouterLink :to="townLink(s, s.year, s.month)">{{ s.name }}</RouterLink>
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

.weeknav {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 8px;
}

.weeknav p {
  margin: 0;
  min-width: 80px;
  text-align: center;
}

.sub {
  margin: 8px 0 32px;
  max-width: 640px;
}

.scroll {
  overflow-x: auto;
}

.grid {
  width: 100%;
  min-width: 860px;
  border-collapse: separate;
  border-spacing: 0;
  table-layout: fixed;
}

.grid th,
.grid td {
  padding: 10px;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
  text-align: left;
}

.grid thead th {
  font-size: 0.85rem;
  color: var(--ink-2);
}

.grid tbody th {
  width: 140px;
  font-size: 0.9rem;
}

/* I dag fremhæves, så chefen straks kan se, hvor ugen står (fund 33). */
.today {
  background: var(--accent-container);
}

thead .today {
  border-radius: 12px 12px 0 0;
  color: var(--accent) !important;
}

.today-tag {
  display: block;
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.sheet {
  display: grid;
  gap: 2px;
  margin-bottom: 8px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--surface);
  border: 1px solid rgb(11 12 15 / 0.1);
}

.name {
  font-weight: 700;
  font-size: 0.9rem;
  color: var(--ink);
  text-decoration: none;
}

.name:hover {
  color: var(--accent);
  text-decoration: underline;
}

.small {
  font-size: 0.8rem;
}

.status {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.8rem;
  font-weight: 600;
}

.status.done {
  color: #1e6b34;
}

.status.busy {
  color: var(--accent);
}

.status.todo,
.status.muted {
  color: var(--ink-2);
}

.order {
  display: flex;
  gap: 4px;
  margin-top: 4px;
}

.order button {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 1px solid var(--line);
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
}

.order button:disabled {
  opacity: 0.3;
  cursor: default;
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
