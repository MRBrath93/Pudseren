<script setup>
// Organisme: én arbejdsseddel (C4 i Figma). Kunderne i rækkefølge, medarbejder og dag, og status.
// Rækkefølgen kan ændres med pilene (virker også med tastaturet) eller ved at trække en kunde.
import { ref, watch } from 'vue';
import { PhArrowDown, PhArrowUp, PhDotsSixVertical } from '@phosphor-icons/vue';
import IconButton from '../atoms/IconButton.vue';
import MoreMenu from '../molecules/MoreMenu.vue';
import StatusLine from '../molecules/StatusLine.vue';
import { count, shortDate } from '../../lib/months.js';

const props = defineProps({
  sheet: { type: Object, required: true },
  workers: { type: Array, required: true },
  roll: { type: Number, required: true },
  approved: { type: Boolean, default: false },
  canEdit: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
  minDate: { type: String, required: true }, // dagen skal ligge i rullets måned
  maxDate: { type: String, required: true },
  menuFor: { type: Function, required: true }, // (kunde, seddel) → grupperne til ⋯-menuen
});
const emit = defineEmits(['reorder', 'assign']);

// ════════ Medarbejder og dag ════════
// Den gemte medarbejder, ellers den foreslåede fra sidste gang.
const form = ref({});
watch(
  () => props.sheet,
  (s) => {
    form.value = {
      worker_id: s.worker_id ?? s.suggested_worker_id ?? '',
      work_date: s.work_date ?? '',
      day_order: s.day_order ?? 1,
    };
  },
  { immediate: true },
);

function save() {
  emit('assign', {
    worker_id: form.value.worker_id ? Number(form.value.worker_id) : null,
    work_date: form.value.work_date || null,
    day_order: Number(form.value.day_order) || 1,
  });
}

// ════════ Rækkefølge ════════
function idsWithMove(from, to) {
  const ids = props.sheet.customer_list.map((c) => c.id);
  const [id] = ids.splice(from, 1);
  ids.splice(to, 0, id);
  return ids;
}

function move(index, step) {
  emit('reorder', idsWithMove(index, index + step));
}

// Træk og slip er en genvej. Pilene er stadig der, så det ikke er den eneste vej.
const dragIndex = ref(null);
const overIndex = ref(null);

function onDragStart(index, event) {
  dragIndex.value = index;
  event.dataTransfer.effectAllowed = 'move';
}

function onDragOver(index, event) {
  if (dragIndex.value === null) return;
  event.preventDefault();
  overIndex.value = index;
}

function onDrop(index) {
  const from = dragIndex.value;
  onDragEnd();
  if (from !== null && from !== index) emit('reorder', idsWithMove(from, index));
}

function onDragEnd() {
  dragIndex.value = null;
  overIndex.value = null;
}

const workerName = (id) => props.workers.find((w) => w.id === Number(id))?.name ?? '';
</script>

<template>
  <article class="card sheet">
    <header class="head">
      <h3>{{ sheet.name }}</h3>
      <span>{{ count(sheet.customer_list.length, 'kunde', 'kunder') }}</span>
    </header>

    <ol class="order">
      <li
        v-for="(c, i) in sheet.customer_list"
        :key="c.id"
        :draggable="canEdit && !busy"
        :class="{ dragging: dragIndex === i, over: overIndex === i }"
        @dragstart="onDragStart(i, $event)"
        @dragover="onDragOver(i, $event)"
        @drop.prevent="onDrop(i)"
        @dragend="onDragEnd"
      >
        <PhDotsSixVertical weight="duotone" v-if="canEdit" :size="16" class="grip" aria-hidden="true" />
        <span class="pos">{{ i + 1 }}</span>
        <span class="who"><strong>{{ c.name }}</strong><span class="muted">{{ c.address }}</span></span>
        <span v-if="canEdit" class="tools">
          <IconButton :label="`Flyt ${c.name} op`" :disabled="busy || i === 0" @click="move(i, -1)">
            <PhArrowUp weight="duotone" :size="16" aria-hidden="true" />
          </IconButton>
          <IconButton :label="`Flyt ${c.name} ned`" :disabled="busy || i === sheet.customer_list.length - 1" @click="move(i, 1)">
            <PhArrowDown weight="duotone" :size="16" aria-hidden="true" />
          </IconButton>
          <MoreMenu :label="`Handlinger for ${c.name}`" :groups="menuFor(c, sheet)" />
        </span>
      </li>
    </ol>

    <form v-if="canEdit" class="assign" @submit.prevent="save">
      <div class="field">
        <label :for="`worker-${sheet.id}`">
          Medarbejder
          <span v-if="!sheet.worker_id && sheet.suggested_worker_id" class="suggested">foreslået fra sidste gang</span>
        </label>
        <select :id="`worker-${sheet.id}`" v-model="form.worker_id">
          <option value="">Vælg medarbejder</option>
          <option v-for="w in workers" :key="w.id" :value="w.id">{{ w.name }}</option>
        </select>
      </div>
      <div class="field">
        <label :for="`date-${sheet.id}`">Dag</label>
        <input :id="`date-${sheet.id}`" v-model="form.work_date" type="date" :min="minDate" :max="maxDate" />
      </div>
      <div class="field">
        <label :for="`order-${sheet.id}`">Nr. på dagen</label>
        <input :id="`order-${sheet.id}`" v-model="form.day_order" type="number" min="1" max="20" />
      </div>
      <button class="btn btn-primary" type="submit" :disabled="busy">Gem dag og medarbejder</button>
    </form>

    <footer class="foot">
      <StatusLine v-if="sheet.worker_id && sheet.work_date">Tildelt {{ sheet.worker_name }} · {{ shortDate(sheet.work_date) }}</StatusLine>
      <StatusLine v-else tone="warn">Mangler medarbejder og dag</StatusLine>
      <span class="muted small">
        <template v-if="approved">Sendt til {{ sheet.worker_name || workerName(form.worker_id) }}s telefon.</template>
        <template v-else>Sendes til medarbejderens telefon, når rul {{ roll }}. er godkendt.</template>
      </span>
    </footer>
  </article>
</template>

<style scoped>
.sheet {
  padding: 0;
  overflow: hidden;
  margin-bottom: 24px;
}

.head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: 16px 20px;
  background: #124b64;
  background: linear-gradient(135deg in oklch, #246582, #013346);
  color: #fff;
}

.head h3 {
  margin: 0;
  font-size: 1.125rem;
}

.head span {
  color: rgb(255 255 255 / 0.8);
}

.order {
  margin: 0;
  padding: 8px 20px;
  list-style: none;
}

.order li {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
}

.order li[draggable='true'] {
  cursor: grab;
}

.order li.dragging {
  opacity: 0.4;
}

/* Viser, hvor kunden lander. */
.order li.over {
  box-shadow: inset 0 2px 0 var(--accent);
}

.grip {
  color: var(--outline);
}

.pos {
  width: 24px;
  font-weight: 700;
  color: var(--ink-2);
}

.who {
  display: grid;
  flex: 1;
  min-width: 0;
  font-size: 0.9rem;
}

.tools {
  display: flex;
  gap: 2px;
}

.assign {
  display: grid;
  grid-template-columns: 1fr 1fr 110px;
  gap: 12px;
  align-items: end;
  padding: 16px 20px;
  border-top: 1px solid var(--line);
}

.assign .btn {
  grid-column: 1 / -1;
}

.suggested {
  margin-left: 6px;
  font-weight: 500;
  color: var(--accent);
}

.foot {
  display: grid;
  gap: 4px;
  padding: 12px 20px 16px;
  background: var(--soft);
  font-size: 0.875rem;
}

.small {
  font-size: 0.8rem;
}

@media (max-width: 1000px) {
  .assign {
    grid-template-columns: 1fr;
  }
}
</style>
