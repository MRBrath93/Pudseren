<script setup>
// Organisme: ugeskemaet (C10 i Figma). Medarbejderne som rækker og dagene som kolonner, ligesom chefen
// fordeler arbejdet i dag. I dag er fremhævet, så chefen straks kan se, hvor ugen står (fund 33).
import DaySheet from '../molecules/DaySheet.vue';

const props = defineProps({
  days: { type: Array, required: true }, // ['2026-11-23', …]
  workers: { type: Array, required: true },
  sheets: { type: Array, required: true },
  today: { type: String, required: true },
  sheetLink: { type: Function, required: true }, // seddel → adressen til byens side
  canMove: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['reorder']);

// Sedlerne for en medarbejder på en dag i den rækkefølge, chefen har valgt.
function cell(workerId, day) {
  return props.sheets.filter((s) => s.worker_id === workerId && s.work_date === day);
}

// Flyt en seddel én plads op eller ned på dagen og send den nye rækkefølge op.
function move(list, index, step) {
  const ids = list.map((s) => s.assignment_id);
  const [id] = ids.splice(index, 1);
  ids.splice(index + step, 0, id);
  emit('reorder', list[0].work_date, ids);
}

// "2026-11-23" → "Man. 23."
function dayLabel(iso) {
  const d = new Date(`${iso}T12:00:00`);
  const weekday = d.toLocaleDateString('da-DK', { weekday: 'short' });
  return `${weekday[0].toUpperCase()}${weekday.slice(1)} ${d.getDate()}.`;
}
</script>

<template>
  <div class="scroll">
    <table class="grid">
      <thead>
        <tr>
          <th scope="col"><span class="visually-hidden">Medarbejder</span></th>
          <th v-for="day in days" :key="day" scope="col" :class="{ today: day === today }">
            {{ dayLabel(day) }}<span v-if="day === today" class="today-tag">I dag</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="w in workers" :key="w.id">
          <th scope="row">{{ w.name }}</th>
          <td v-for="day in days" :key="day" :class="{ today: day === today }">
            <DaySheet
              v-for="(sheet, i) in cell(w.id, day)"
              :key="sheet.assignment_id"
              :sheet="sheet"
              :position="i + 1"
              :to="sheetLink(sheet)"
              :can-move="canMove && cell(w.id, day).length > 1"
              :first="i === 0"
              :last="i === cell(w.id, day).length - 1"
              :busy="busy"
              @move="(step) => move(cell(w.id, day), i, step)"
            />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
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

th,
td {
  padding: 10px;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
  text-align: left;
}

thead th {
  font-size: 0.85rem;
  color: var(--ink-2);
}

tbody th {
  width: 140px;
  font-size: 0.9rem;
}

.today {
  background: var(--accent-container);
}

thead .today {
  border-radius: 12px 12px 0 0;
  color: var(--accent);
}

.today-tag {
  display: block;
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
</style>
