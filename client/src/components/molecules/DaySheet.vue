<script setup>
// Molekyle: én seddel i ugeoversigten som en lille bunke (C10 i Figma) med navn, rul, antal kunder og status.
// Status står som tekst med en prik, så farven ikke er det eneste tegn (fund 32).
// unassigned: sedlen mangler medarbejder og dag og står under "Ikke tildelt" med orange stiplet kant.
// Måneden står med, fordi en uge over et månedsskifte kan have samme seddel i begge måneder.
import { computed } from 'vue';
import { PhArrowDown, PhArrowUp } from '@phosphor-icons/vue';
import IconButton from '../atoms/IconButton.vue';
import ProgressBar from '../atoms/ProgressBar.vue';
import StatusLine from './StatusLine.vue';
import { rollName } from '../../lib/rolls.js';
import { count, monthName } from '../../lib/months.js';

const props = defineProps({
  sheet: { type: Object, required: true },
  position: { type: Number, default: 0 }, // 1, 2, 3 … på dagen. 0 = vises ikke (kun én seddel)
  to: { type: String, required: true },
  unassigned: { type: Boolean, default: false },
  suggested: { type: String, default: '' }, // navnet på medarbejderen, der havde sedlen sidst
  canMove: { type: Boolean, default: false },
  first: { type: Boolean, default: false },
  last: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['move']);

const status = computed(() => {
  const s = props.sheet;
  // Det mest sandsynlige først: sedlen er ikke startet endnu.
  if (props.unassigned) return { text: 'Mangler medarbejder og dag', tone: 'warn' };
  if (!s.approved) return { text: 'Ikke godkendt', tone: 'grey' };
  if (s.visited === 0) return { text: 'Ikke startet', tone: 'grey' };
  if (s.visited === s.customers) return { text: 'Pudset', tone: 'ok' };
  return { text: `I gang ${s.visited} af ${s.customers}`, tone: 'info' };
});
</script>

<template>
  <!-- setData er nødvendig, for at Firefox vil trække. Linket trækkes ikke for sig, så det altid er hele sedlen. -->
  <div class="day-sheet" :class="{ unassigned }" @dragstart="(e) => e.dataTransfer.setData('text/plain', sheet.name)">
    <RouterLink :to="to" class="head" draggable="false">
      <template v-if="position">{{ position }} · </template>{{ sheet.name }}
    </RouterLink>
    <div class="body">
      <span class="muted small">
        {{ rollName(sheet.roll) }}<template v-if="unassigned"> i {{ monthName(sheet.month) }}</template> · {{ count(sheet.customers, 'kunde', 'kunder') }}
      </span>
      <ProgressBar
        v-if="status.tone === 'info'"
        :value="sheet.visited"
        :max="sheet.customers"
        :label="status.text"
        :height="4"
      />
      <StatusLine :tone="status.tone" class="small">{{ status.text }}</StatusLine>
      <!-- Et forslag, ikke et valg (fund 31): kursiv og med ordet "foreslået". -->
      <span v-if="suggested" class="suggested small">Foreslået: {{ suggested }}, som havde den sidst</span>
      <span v-if="canMove" class="order">
        <IconButton :label="`Flyt ${sheet.name} op`" :size="28" bordered :disabled="busy || first" @click="emit('move', -1)">
          <PhArrowUp weight="duotone" :size="14" aria-hidden="true" />
        </IconButton>
        <IconButton :label="`Flyt ${sheet.name} ned`" :size="28" bordered :disabled="busy || last" @click="emit('move', 1)">
          <PhArrowDown weight="duotone" :size="14" aria-hidden="true" />
        </IconButton>
      </span>
    </div>
  </div>
</template>

<style scoped>
/* En lille bunke: blå top og et kort under, ligesom bunkerne på Rul-siden. */
.day-sheet {
  position: relative;
  margin: 0 6px 16px 0;
  border: 1px solid rgb(11 12 15 / 0.1);
  border-radius: 10px;
  background: var(--surface);
  box-shadow: 4px 4px 0 #b9d3de;
}

.head {
  display: block;
  padding: 8px 10px;
  border-radius: 9px 9px 0 0;
  background: #124b64;
  background: linear-gradient(135deg in oklch, #246582, #013346);
  color: #fff;
  font-size: 0.85rem;
  font-weight: 600;
  text-decoration: none;
}

.head:hover {
  text-decoration: underline;
}

/* Kan sedlen trækkes, viser musen det. */
.day-sheet[draggable='true'] {
  cursor: grab;
}

.body {
  display: grid;
  gap: 6px;
  padding: 8px 10px 10px;
}

.small {
  font-size: 0.8rem;
}

/* Mangler medarbejder og dag: orange og stiplet, så den skiller sig ud fra de tildelte. */
.unassigned {
  border: 1px dashed #d9822b;
  box-shadow: 4px 4px 0 #f6d9bd;
}

.unassigned .head {
  background: #fdf0e6;
  color: #a64b06;
}

.suggested {
  font-style: italic;
  color: var(--accent);
}

.order {
  display: flex;
  gap: 4px;
}
</style>
