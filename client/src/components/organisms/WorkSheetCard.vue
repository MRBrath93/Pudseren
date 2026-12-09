<script setup>
// Organisme: én arbejdsseddel (C4 i Figma). Lukket viser den kun det vigtigste på én linje:
// antal kunder, medarbejder, dag og om den er tildelt. Åben kan kunderne flyttes, og dag og
// medarbejder rettes. Rækkefølgen kan ændres med pilene (virker også med tastaturet) eller ved at trække.
import { computed, ref, watch } from 'vue';
import { ChevronRight } from '@lucide/vue';
import { PhArrowDown, PhArrowUp, PhCheck, PhDotsSixVertical } from '@phosphor-icons/vue';
import AppButton from '../atoms/AppButton.vue';
import AppTag from '../atoms/AppTag.vue';
import IconButton from '../atoms/IconButton.vue';
import MoreMenu from '../molecules/MoreMenu.vue';
import SelectField from '../molecules/SelectField.vue';
import TextField from '../molecules/TextField.vue';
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
// reorder: ny rækkefølge på sedlen. assign: ny medarbejder eller dag. Siden gemmer det.
const emit = defineEmits(['reorder', 'assign']);

// ════════ Medarbejder og dag ════════
// Felterne til medarbejder og dag. Medarbejderen er den gemte, ellers den foreslåede fra sidste gang.
// Felterne fyldes igen, hver gang sedlen ændrer sig.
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

// Gemmer, hvem der tager sedlen, og hvilken dag.
function save() {
  emit('assign', {
    worker_id: form.value.worker_id ? Number(form.value.worker_id) : null,
    work_date: form.value.work_date || null,
    day_order: Number(form.value.day_order) || 1,
  });
}

// ════════ Rækkefølge ════════
// Kundernes id'er i den nye rækkefølge, når én kunde flyttes fra plads from til plads to.
function idsWithMove(from, to) {
  const ids = [];
  for (const c of props.sheet.customer_list) ids.push(c.id);
  const [id] = ids.splice(from, 1);
  ids.splice(to, 0, id);
  return ids;
}

// Pilene op og ned flytter en kunde én plads.
function move(index, step) {
  emit('reorder', idsWithMove(index, index + step));
}

// Træk og slip er en genvej. Pilene er stadig der, så det ikke er den eneste vej.
const dragIndex = ref(null); // pladsen på kunden, der trækkes
const overIndex = ref(null); // pladsen, kunden holdes over

// Chefen kan trække kunderne rundt på sedlen. Pilene gør det samme uden mus.
function onDragStart(index, event) {
  dragIndex.value = index;
  event.dataTransfer.effectAllowed = 'move';
}

// Viser, hvor kunden lander.
function onDragOver(index, event) {
  if (dragIndex.value === null) return;
  event.preventDefault();
  overIndex.value = index;
}

// Kunden er sluppet på sin nye plads, og den nye rækkefølge gemmes.
function onDrop(index) {
  const from = dragIndex.value;
  onDragEnd();
  if (from !== null && from !== index) emit('reorder', idsWithMove(from, index));
}

// Trækket er slut, også hvis det blev afbrudt.
function onDragEnd() {
  dragIndex.value = null;
  overIndex.value = null;
}

// ════════ Linjen på den lukkede seddel ════════
// Sedlen har både medarbejder og dag.
const assigned = computed(() => Boolean(props.sheet.worker_id && props.sheet.work_date));
// Sedlen er husket fra sidste gang, rullet kom: medarbejderen er foreslået, men dagen mangler (C9 i Figma).
const suggested = computed(() => !props.sheet.worker_id && Boolean(props.sheet.suggested_worker_id));
// En seddel, der mangler noget, står åben fra start, så chefen kan vælge dag med det samme.
const open = ref(props.canEdit && !assigned.value);

// Mærket siger præcis, hvad der mangler. En foreslået medarbejder tæller som valgt.
const missingText = computed(() => {
  const hasWorker = props.sheet.worker_id || suggested.value;
  if (hasWorker && !props.sheet.work_date) return 'Mangler dag';
  if (props.sheet.work_date && !hasWorker) return 'Mangler medarbejder';
  return 'Mangler medarbejder og dag';
});
// Medarbejderens fornavn, fx "Lars".
const firstName = computed(() => (props.sheet.worker_name ?? '').split(' ')[0]);
// Ejefald på dansk: "Lars' telefon", men "Camillas telefon".
const owner = computed(() => (firstName.value.endsWith('s') ? `${firstName.value}'` : `${firstName.value}s`));

// Linjen på den lukkede seddel, fx "6 kunder · Lars · tir 24. nov.".
const summary = computed(() => {
  const parts = [count(props.sheet.customer_list.length, 'kunde', 'kunder')];
  if (assigned.value) parts.push(props.sheet.worker_name, shortDate(props.sheet.work_date));
  return parts.join(' · ');
});

// Teksten om, hvornår sedlen kommer på medarbejderens telefon.
const phoneText = computed(() => {
  // Det mest sandsynlige først: sedlen er tildelt, men rullet er ikke godkendt endnu.
  if (assigned.value && !props.approved) return `Sendes til ${owner.value} telefon, når ${props.roll}. rul er godkendt.`;
  if (assigned.value) return `Sendt til ${owner.value} telefon.`;
  if (suggested.value) return 'Sedlen er husket fra sidste gang. Vælg dag – medarbejderen er foreslået.';
  return 'Vælg dag og medarbejder, før rullet kan godkendes.';
});
</script>

<template>
  <article class="sheet" :class="{ open, todo: !assigned }">
    <button class="head" type="button" :aria-expanded="open" @click="open = !open">
      <span class="info">
        <strong>{{ sheet.name }}</strong>
        <span class="muted">{{ summary }}</span>
        <span class="muted small">{{ phoneText }}</span>
      </span>
      <AppTag v-if="assigned" tone="done"><template #icon><PhCheck :size="12" aria-hidden="true" /></template>Tildelt {{ firstName }}</AppTag>
      <AppTag v-else tone="warn">{{ missingText }}</AppTag>
      <ChevronRight :size="18" class="chevron" aria-hidden="true" />
    </button>

    <div v-if="open" class="body">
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
          <span class="pos" aria-hidden="true">{{ i + 1 }}</span>
          <span class="who"><span>{{ c.name }}</span><span class="muted small">{{ c.address }}</span></span>
          <span v-if="canEdit" class="tools">
            <IconButton :label="`Flyt ${c.name} op`" :size="32" :disabled="busy || i === 0" @click="move(i, -1)">
              <PhArrowUp weight="duotone" :size="16" aria-hidden="true" />
            </IconButton>
            <IconButton :label="`Flyt ${c.name} ned`" :size="32" :disabled="busy || i === sheet.customer_list.length - 1" @click="move(i, 1)">
              <PhArrowDown weight="duotone" :size="16" aria-hidden="true" />
            </IconButton>
            <MoreMenu :label="`Handlinger for ${c.name}`" :groups="menuFor(c, sheet)" />
          </span>
          <PhDotsSixVertical v-if="canEdit" :size="20" class="grip" aria-hidden="true" />
        </li>
      </ol>

      <form v-if="canEdit" class="assign" @submit.prevent="save">
        <TextField :id="`date-${sheet.id}`" v-model="form.work_date" label="Dag" type="date" :min="minDate" :max="maxDate" />
        <SelectField :id="`worker-${sheet.id}`" v-model="form.worker_id">
          <template #label>Medarbejder<span v-if="suggested" class="suggested">· foreslået</span></template>
          <option value="">Vælg medarbejder</option>
          <option v-for="w in workers" :key="w.id" :value="w.id">{{ w.name }}</option>
        </SelectField>
        <TextField :id="`order-${sheet.id}`" v-model="form.day_order" label="Nr. på dagen" type="number" min="1" max="20" />
        <AppButton type="submit" :disabled="busy">Gem dag og medarbejder</AppButton>
      </form>
    </div>
  </article>
</template>

<style scoped>
.sheet {
  margin-bottom: var(--space-4);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--surface);
}

/* Mangler dag eller medarbejder: orange kant, så den falder i øjnene blandt de færdige sedler. */
.sheet.todo {
  border: 2px solid var(--warn);
}

.head {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  padding: var(--space-4) var(--space-5);
  border: 0;
  border-radius: var(--radius);
  background: none;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.head:hover {
  background: var(--soft);
}

.info {
  display: grid;
  flex: 1;
  min-width: 0;
  font-size: var(--text-md);
}

.info strong {
  font-size: var(--text-base);
  font-weight: 600;
}

.chevron {
  flex: none;
  transition: transform 0.15s ease-out;
}

.open .chevron {
  transform: rotate(90deg);
}

.body {
  border-top: 1px solid var(--line);
}

.order {
  margin: 0;
  padding: var(--space-2) var(--space-5);
  list-style: none;
}

.order li {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-2) 0;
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

.pos {
  display: grid;
  place-items: center;
  flex: none;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--ink);
  color: var(--on-accent);
  font-size: 0.7rem;
  font-weight: 700;
}

.who {
  display: grid;
  flex: 1;
  min-width: 0;
  font-size: var(--text-md);
}

.tools {
  display: flex;
  gap: 2px;
}

.grip {
  color: var(--ink-2);
}

.assign {
  display: grid;
  grid-template-columns: 1fr 1fr 110px;
  gap: var(--space-3);
  align-items: end;
  padding: var(--space-4) var(--space-5) var(--space-5);
}

.assign .btn {
  grid-column: 1 / -1;
}

.suggested {
  margin-left: var(--space-1);
  font-weight: 500;
  color: var(--accent);
}

.small {
  font-size: var(--text-sm);
}

@media (max-width: 1000px) {
  .assign {
    grid-template-columns: 1fr;
  }
}
</style>
