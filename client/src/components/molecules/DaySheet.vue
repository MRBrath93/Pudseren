<script setup>
// Molekyle: én seddel i ugeoversigten med navn, antal kunder og status.
// Status står som tekst (og flueben, når den er pudset), så farven ikke er det eneste tegn (fund 32).
import { computed } from 'vue';
import { PhArrowDown, PhArrowUp, PhCheck } from '@phosphor-icons/vue';
import IconButton from '../atoms/IconButton.vue';

const props = defineProps({
  sheet: { type: Object, required: true },
  position: { type: Number, required: true }, // 1, 2, 3 … på dagen
  to: { type: String, required: true },
  canMove: { type: Boolean, default: false },
  first: { type: Boolean, default: false },
  last: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['move']);

const status = computed(() => {
  const s = props.sheet;
  if (!s.approved) return { text: 'Ikke godkendt', tone: 'todo' };
  if (s.visited === s.customers) return { text: 'Pudset', tone: 'done' };
  if (s.visited > 0) return { text: `${s.visited} af ${s.customers}`, tone: 'busy' };
  return { text: 'Ikke startet', tone: 'todo' };
});
</script>

<template>
  <div class="sheet">
    <RouterLink :to="to" class="name">{{ position }}. {{ sheet.name }}</RouterLink>
    <span class="muted small">{{ sheet.roll }}. rul · {{ sheet.customers }} kunder</span>
    <span class="status" :class="status.tone">
      <PhCheck weight="duotone" v-if="status.tone === 'done'" :size="14" aria-hidden="true" />{{ status.text }}
    </span>
    <span v-if="canMove" class="order">
      <IconButton :label="`Flyt ${sheet.name} op`" :size="28" bordered :disabled="busy || first" @click="emit('move', -1)">
        <PhArrowUp weight="duotone" :size="14" aria-hidden="true" />
      </IconButton>
      <IconButton :label="`Flyt ${sheet.name} ned`" :size="28" bordered :disabled="busy || last" @click="emit('move', 1)">
        <PhArrowDown weight="duotone" :size="14" aria-hidden="true" />
      </IconButton>
    </span>
  </div>
</template>

<style scoped>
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

.done {
  color: #1e6b34;
}

.busy {
  color: var(--accent);
}

.todo {
  color: var(--ink-2);
}

.order {
  display: flex;
  gap: 4px;
  margin-top: 4px;
}
</style>
