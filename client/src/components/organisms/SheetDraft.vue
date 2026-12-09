<script setup>
// Organisme: en ny arbejdsseddel, mens den bliver lavet (C4 i Figma, "Ny arbejdsseddel").
// Kunderne, chefen markerer til venstre, kommer ind her i den rækkefølge, de blev markeret.
// Chefen kan trække dem i den rigtige rækkefølge, vælge dag og medarbejder og gemme det hele på én gang.
import { ref, watch } from 'vue';
import { PhArrowDown, PhArrowUp, PhDotsSixVertical } from '@phosphor-icons/vue';
import AppButton from '../atoms/AppButton.vue';
import IconButton from '../atoms/IconButton.vue';
import SelectField from '../molecules/SelectField.vue';
import TextField from '../molecules/TextField.vue';

const props = defineProps({
  name: { type: String, required: true }, // fx "Flauenskjold 2"
  roll: { type: Number, required: true },
  customers: { type: Array, required: true }, // de markerede kunder
  workers: { type: Array, required: true },
  minDate: { type: String, required: true }, // dagen skal ligge i rullets måned
  maxDate: { type: String, required: true },
  busy: { type: Boolean, default: false },
});
// save: gem sedlen. cancel: chefen fortryder den nye seddel.
const emit = defineEmits(['save', 'cancel']);

// ════════ Rækkefølge ════════
// order er kunderne i den rækkefølge, chefen har sat dem. Nye markeringer kommer sidst,
// og fjernede tages ud. Resten bliver, hvor chefen satte dem.
const order = ref([]);
watch(
  () => props.customers,
  (customers) => {
    const marked = new Set();
    for (const c of customers) marked.add(c.id);
    // Først de kunder, der stadig er markeret, i chefens rækkefølge. Så de nye bagest.
    const next = [];
    for (const id of order.value) {
      if (marked.has(id)) next.push(id);
    }
    const kept = new Set(next);
    for (const c of customers) {
      if (!kept.has(c.id)) next.push(c.id);
    }
    order.value = next;
  },
  { immediate: true },
);
// Hele kunden ud fra et id, så sedlen kan vise navn og adresse.
const byId = (id) => props.customers.find((c) => c.id === id);

// Flytter en kunde fra én plads til en anden i den nye seddel.
function moveTo(from, to) {
  const ids = [...order.value];
  const [id] = ids.splice(from, 1);
  ids.splice(to, 0, id);
  order.value = ids;
}

// Træk og slip er en genvej. Pilene er der også, så det virker med tastaturet.
const dragIndex = ref(null); // pladsen på kunden, der trækkes
const overIndex = ref(null); // pladsen, kunden holdes over

// En kunde, der trækkes, er sluppet på en ny plads.
function onDrop(index) {
  if (dragIndex.value !== null && dragIndex.value !== index) moveTo(dragIndex.value, index);
  dragIndex.value = null;
  overIndex.value = null;
}

// ════════ Dag og medarbejder ════════
// Begge kan vente: sedlen kan gemmes uden, og så mangler den bare medarbejder og dag.
const workDate = ref('');
const workerId = ref('');

// Gemmer den nye seddel. Medarbejder og dag kan vælges nu eller senere.
function save() {
  emit('save', {
    customer_ids: order.value,
    work_date: workDate.value || null,
    worker_id: workerId.value ? Number(workerId.value) : null,
  });
}
</script>

<template>
  <form class="draft" aria-labelledby="draft-title" @submit.prevent="save">
    <h3 id="draft-title">Ny arbejdsseddel · {{ name }}</h3>

    <div class="fields">
      <TextField id="draft-date" v-model="workDate" label="Dag" type="date" :min="minDate" :max="maxDate" />
      <SelectField id="draft-worker" v-model="workerId" label="Medarbejder">
        <option value="">Vælg medarbejder</option>
        <option v-for="w in workers" :key="w.id" :value="w.id">{{ w.name }}</option>
      </SelectField>
    </div>

    <ol class="order">
      <li
        v-for="(id, i) in order"
        :key="id"
        draggable="true"
        :class="{ dragging: dragIndex === i, over: overIndex === i }"
        @dragstart="dragIndex = i"
        @dragover.prevent="overIndex = i"
        @drop.prevent="onDrop(i)"
        @dragend="dragIndex = null; overIndex = null"
      >
        <span class="pos" aria-hidden="true">{{ i + 1 }}</span>
        <span class="who">
          <span>{{ byId(id)?.name }}</span>
          <span class="muted small">{{ byId(id)?.address }}</span>
        </span>
        <span class="tools">
          <IconButton :label="`Flyt ${byId(id)?.name} op`" :size="32" :disabled="i === 0" @click="moveTo(i, i - 1)">
            <PhArrowUp weight="duotone" :size="16" aria-hidden="true" />
          </IconButton>
          <IconButton :label="`Flyt ${byId(id)?.name} ned`" :size="32" :disabled="i === order.length - 1" @click="moveTo(i, i + 1)">
            <PhArrowDown weight="duotone" :size="16" aria-hidden="true" />
          </IconButton>
        </span>
        <PhDotsSixVertical :size="20" class="grip" aria-hidden="true" />
      </li>
    </ol>

    <p class="muted small">
      Træk kortene for at ændre rækkefølgen. Sedlen huskes til næste gang, {{ roll }}. rul kommer igen.
    </p>

    <div class="buttons">
      <AppButton size="large" type="submit" :disabled="busy || !order.length">Gem arbejdsseddel</AppButton>
      <AppButton variant="text" @click="emit('cancel')">Annuller</AppButton>
    </div>
    <slot />
  </form>
</template>

<style scoped>
.draft {
  display: grid;
  gap: var(--space-3);
  padding: var(--space-5);
  border: 2px solid var(--accent);
  border-radius: var(--radius);
  background: var(--surface);
}

h3 {
  margin: 0 0 var(--space-1);
  font-size: var(--text-base);
  font-weight: 600;
}

.fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-3);
}

.order {
  display: grid;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.order li {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: var(--space-3) 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--surface);
  cursor: grab;
}

.order li.dragging {
  opacity: 0.4;
}

/* Viser, hvor kunden lander. */
.order li.over {
  border-color: var(--accent);
}

.pos {
  display: grid;
  place-items: center;
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--ink);
  color: var(--on-accent);
  font-size: var(--text-xs);
  font-weight: 700;
}

.who {
  display: grid;
  flex: 1;
  min-width: 0;
}

/* Pilene fylder kun, når musen er over kortet, eller de har fokus fra tastaturet. */
.tools {
  display: flex;
  gap: 2px;
  opacity: 0;
}

.order li:hover .tools,
.tools:focus-within {
  opacity: 1;
}

.grip {
  color: var(--ink-2);
}

.small {
  margin: 0;
  font-size: var(--text-sm);
}

.buttons {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-1);
}

@media (hover: none) {
  .tools {
    opacity: 1;
  }
}

@media (max-width: 600px) {
  .fields {
    grid-template-columns: 1fr;
  }
}
</style>
