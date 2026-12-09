<script setup>
// Organisme: ugeskemaet (C10 i Figma). Medarbejderne som rækker og dagene som kolonner, ligesom chefen
// fordeler arbejdet i dag. I dag er fremhævet, så chefen straks kan se, hvor ugen står (fund 33).
// En seddel kan trækkes hen på en medarbejder og en dag. Siden (WeekView) holder styr på, hvilken
// seddel der trækkes, og gemmer, når den slippes (drop).
import { ref } from 'vue';
import { avatarUrl } from '../../lib/avatar.js';
import AppAvatar from '../atoms/AppAvatar.vue';
import DaySheet from '../molecules/DaySheet.vue';

const props = defineProps({
  days: { type: Array, required: true }, // ['2026-11-23', …]
  workers: { type: Array, required: true },
  sheets: { type: Array, required: true },
  today: { type: String, required: true },
  sheetLink: { type: Function, required: true }, // seddel → adressen til byens side
  canMove: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
  dragging: { type: Boolean, default: false }, // en seddel trækkes lige nu
  suggestedWorkerId: { type: Number, default: null }, // medarbejderen, der havde den trukne seddel sidst
});
// reorder: ny rækkefølge på en dag. drag: en seddel bliver trukket. drop: sedlen er sluppet.
const emit = defineEmits(['reorder', 'drag', 'drop']);

// Feltet, sedlen holdes over, så det kan fremhæves.
const over = ref(null);
// Et navn for hvert felt i skemaet, fx "3|2026-11-24" for medarbejder 3 tirsdag.
const key = (workerId, day) => `${workerId}|${day}`;

// Chefen har trukket en seddel hen på en medarbejder og en dag.
function onDrop(workerId, day) {
  over.value = null;
  emit('drop', workerId, day);
}

// Sedlerne for en medarbejder på en dag i den rækkefølge, chefen har valgt.
function cell(workerId, day) {
  const result = [];
  for (const s of props.sheets) {
    if (s.worker_id === workerId && s.work_date === day) result.push(s);
  }
  return result;
}

// Flyt en seddel én plads op eller ned på dagen og send den nye rækkefølge op.
function move(list, index, step) {
  const ids = [];
  for (const s of list) ids.push(s.assignment_id);
  const [id] = ids.splice(index, 1);
  ids.splice(index + step, 0, id);
  emit('reorder', list[0].work_date, ids);
}

// "2026-11-23" → "Man 23."
const WEEKDAYS = ['Søn', 'Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør'];
// Dagens navn og dato i kolonnens overskrift.
function dayLabel(iso) {
  const d = new Date(`${iso}T12:00:00`);
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()}.`;
}
</script>

<template>
  <div class="scroll">
    <table class="grid">
      <thead>
        <tr>
          <th scope="col">Medarbejder</th>
          <th v-for="day in days" :key="day" scope="col">
            <span :class="{ today: day === today }"><template v-if="day === today">I dag · </template>{{ dayLabel(day) }}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="w in workers" :key="w.id">
          <th scope="row">
            <span class="worker"><AppAvatar :name="w.name" :src="avatarUrl(w.id, w.avatar)" :size="32" />{{ w.name }}</span>
            <span v-if="dragging && w.id === suggestedWorkerId" class="suggested-tag">Havde sedlen sidst</span>
          </th>
          <td
            v-for="day in days"
            :key="day"
            :class="{ target: dragging, over: over === key(w.id, day) }"
            @dragover.prevent="over = key(w.id, day)"
            @dragleave="over = over === key(w.id, day) ? null : over"
            @drop.prevent="onDrop(w.id, day)"
          >
            <span v-if="!cell(w.id, day).length" class="empty" aria-label="Ingen sedler">–</span>
            <DaySheet
              v-for="(sheet, i) in cell(w.id, day)"
              :key="sheet.assignment_id"
              :draggable="canMove && !busy"
              @dragstart="emit('drag', sheet)"
              @dragend="emit('drag', null)"
              :sheet="sheet"
              :position="cell(w.id, day).length > 1 ? i + 1 : 0"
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
  min-width: 960px;
  border-collapse: separate;
  border-spacing: 0;
  table-layout: fixed;
}

th,
td {
  padding: 14px var(--space-2);
  border-bottom: 1px solid var(--line);
  vertical-align: top;
  text-align: left;
}

thead th {
  padding: var(--space-2);
  font-size: var(--text-md);
  font-weight: 500;
  color: var(--ink-2);
}

thead th:first-child,
tbody th {
  width: 200px;
}

tbody th {
  font-size: var(--text-base);
  font-weight: 600;
}

/* Medarbejderens billede ved navnet, så chefen hurtigt kan se, hvis række det er. */
.worker {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

/* I dag er fremhævet, så chefen straks kan se, hvor ugen står (fund 33). */
.today {
  display: block;
  margin: -6px -8px;
  padding: 6px var(--space-2);
  border-radius: 10px;
  background: var(--accent-container);
  color: var(--accent);
  font-weight: 600;
}

.empty {
  color: var(--outline);
}

/* Mens en seddel trækkes, viser felterne, at de kan tage imod den. */
td.target {
  outline: 1px dashed var(--outline);
  outline-offset: -4px;
}

/* Medarbejderen fra sidste gang står frem, mens sedlen trækkes. */
.suggested-tag {
  display: block;
  margin-top: var(--space-1);
  font-size: var(--text-xs);
  font-weight: 600;
  font-style: italic;
  color: var(--accent);
}

td.over {
  background: var(--accent-container);
  outline-color: var(--accent);
}
</style>
