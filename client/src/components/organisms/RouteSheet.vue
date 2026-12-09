<script setup>
// Organisme: én arbejdsseddel på medarbejderens dagens rute (M0 og M1 i Figma).
// Tre måder at vise den på:
//   summary: før ruten er startet. Kun det, hun skal vide på forhånd (ude + inde og nøglekoder).
//   open:    sedlen, hun er i gang med. Alle kunder i chefens rækkefølge.
//   lukket:  de andre sedler. Kun overskriften, så den aktuelle seddel er let at finde.
import { computed } from 'vue';
import { PhCheck, PhKey, PhX } from '@phosphor-icons/vue';
import AppTag from '../atoms/AppTag.vue';
import { RESULT_TEXT } from '../../composables/useToday.js';
import { workLabel } from '../../lib/customers.js';
import { count } from '../../lib/months.js';

const props = defineProps({
  sheet: { type: Object, required: true },
  number: { type: Number, required: true }, // sedlens nummer på dagen
  mode: { type: String, default: 'open' }, // summary | open | closed
});
// toggle: hun trykker på overskriften for at åbne eller lukke sedlen.
const emit = defineEmits(['toggle']);

// Tre tal om sedlen: ude + inde, nøglekoder og klarede kunder.
const counts = computed(() => {
  const result = { both: 0, keys: 0, done: 0 };
  for (const c of props.sheet.customers) {
    if (c.outside && c.inside) result.both += 1;
    if (c.has_key_code) result.keys += 1;
    if (c.visit_result) result.done += 1;
  }
  return result;
});
// Hvert tal for sig: kunder med ude + inde, kunder med nøglekode og klarede kunder.
const both = computed(() => counts.value.both);
const keys = computed(() => counts.value.keys);
const done = computed(() => counts.value.done);

// Linjen under sedlens navn, fx "6 kunder" eller "6 kunder · færdig".
const subtitle = computed(() => {
  const text = count(props.sheet.customers.length, 'kunde', 'kunder');
  // Det mest sandsynlige først: sedlen er ikke færdig.
  if (done.value < props.sheet.customers.length) return text;
  return `${text} · færdig`;
});
</script>

<template>
  <section class="sheet">
    <!-- Overskriften kan trykkes på, så hun selv kan åbne en anden seddel. -->
    <component
      :is="mode === 'summary' ? 'div' : 'button'"
      class="head"
      :type="mode === 'summary' ? null : 'button'"
      :aria-expanded="mode === 'summary' ? null : mode === 'open'"
      @click="mode !== 'summary' && emit('toggle')"
    >
      <h2>{{ number }} · {{ sheet.name }}</h2>
      <span class="sub">{{ subtitle }}</span>
    </component>

    <ul v-if="mode === 'summary'" class="facts">
      <li v-if="both">{{ both === 1 ? '1 kunde skal' : `${both} kunder skal` }} have ude + inde</li>
      <li v-if="keys">{{ count(keys, 'kunde', 'kunder') }} med nøglekode</li>
      <li v-if="!both && !keys">Kun udvendig pudsning, ingen nøglekoder</li>
    </ul>

    <ol v-else-if="mode === 'open'" class="customers">
      <li v-for="(c, i) in sheet.customers" :key="c.id" :class="{ done: c.visit_result }">
        <span class="mark" :class="c.visit_result">
          <PhX v-if="c.visit_result === 'ikke_muligt'" :size="14" weight="bold" aria-hidden="true" />
          <PhCheck v-else-if="c.visit_result" :size="14" weight="bold" aria-hidden="true" />
          <span v-else aria-hidden="true">{{ i + 1 }}</span>
        </span>
        <RouterLink :to="`/dagens-rute/kunde/${c.id}`" class="who">
          <span class="name">{{ c.name }}</span>
          <span class="muted small">{{ c.address }}</span>
          <span v-if="c.visit_result" class="visually-hidden">{{ RESULT_TEXT[c.visit_result] }}</span>
        </RouterLink>
        <AppTag :tone="c.outside && c.inside ? 'soft' : 'grey'">{{ workLabel(c) }}</AppTag>
        <PhKey v-if="c.has_key_code" weight="duotone" :size="18" class="key" aria-label="Har nøglekode" />
      </li>
    </ol>
  </section>
</template>

<style scoped>
.sheet {
  margin-bottom: var(--space-4);
  padding: var(--space-4);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  background: var(--surface);
}

.head {
  display: grid;
  width: 100%;
  padding: var(--space-3) 14px;
  border: 0;
  border-radius: var(--radius-md);
  background: var(--accent-flat);
  background: var(--accent-gradient);
  color: var(--on-accent);
  font: inherit;
  text-align: left;
}

button.head {
  cursor: pointer;
}

h2 {
  font-size: var(--text-lg);
  font-weight: 700;
}

.sub {
  font-size: var(--text-sm);
  color: var(--on-accent-muted);
}

.facts {
  display: grid;
  gap: var(--space-2);
  margin: 14px 0 2px;
  padding: 0 0 0 18px;
  font-size: var(--text-md);
}

.facts li::marker {
  color: var(--accent);
}

.customers {
  margin: var(--space-2) 0 0;
  padding: 0;
  list-style: none;
}

.customers li {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-height: 56px;
  border-bottom: 1px solid var(--line);
}

.customers li:last-child {
  border-bottom: 0;
}

/* Tallet i en grå cirkel. Klarede kunder får et grønt flueben, "ikke muligt" et rødt kryds. */
.mark {
  display: grid;
  place-items: center;
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--soft);
  color: var(--ink-2);
  font-size: var(--text-sm);
  font-weight: 600;
}

.mark.pudset,
.mark.delvist {
  background: var(--done-container);
  color: var(--done);
}

.mark.ikke_muligt {
  background: var(--danger-container);
  color: var(--danger);
}

.who {
  display: grid;
  flex: 1;
  min-width: 0;
  padding: var(--space-2) 0;
  color: var(--ink);
  text-decoration: none;
}

.name {
  font-weight: 600;
}

/* Klarede kunder dæmpes, men ikke så meget, at de ikke kan læses udendørs (fund 48). */
.done .name {
  color: var(--ink-2);
  font-weight: 500;
}

.small {
  font-size: var(--text-sm);
}

.key {
  color: var(--ink-2);
}
</style>
