<script setup>
// Organisme: én arbejdsseddel på medarbejderens dagens rute (M1 i Figma).
// Kunderne i chefens rækkefølge med mærke for ude/inde, nøgle og hvad der er registreret.
import { PhCheck, PhKey, PhX } from '@phosphor-icons/vue';
import AppTag from '../atoms/AppTag.vue';
import { RESULT_TEXT } from '../../composables/useToday.js';
import { workLabel } from '../../lib/customers.js';
import { count } from '../../lib/months.js';

const props = defineProps({
  sheet: { type: Object, required: true },
  number: { type: Number, required: true }, // sedlens nummer på dagen
});

const keyCount = () => props.sheet.customers.filter((c) => c.has_key_code).length;
</script>

<template>
  <section class="sheet">
    <h2>
      <span class="num">{{ number }}</span>
      {{ sheet.name }}
      <span class="muted count">
        {{ count(sheet.customers.length, 'kunde', 'kunder') }}<template v-if="keyCount()"> · {{ keyCount() }} med nøglekode</template>
      </span>
    </h2>

    <ol class="customers">
      <li v-for="c in sheet.customers" :key="c.id" :class="{ done: c.visit_result }">
        <span class="mark" :class="c.visit_result" aria-hidden="true">
          <PhX weight="duotone" v-if="c.visit_result === 'ikke_muligt'" :size="18" />
          <PhCheck weight="duotone" v-else-if="c.visit_result" :size="18" />
        </span>
        <RouterLink :to="`/dagens-rute/kunde/${c.id}`" class="who">
          <strong>{{ c.name }}</strong>
          <span class="muted">{{ c.address }}</span>
          <span v-if="c.visit_result" class="result">{{ RESULT_TEXT[c.visit_result] }}</span>
        </RouterLink>
        <span class="tags">
          <PhKey weight="duotone" v-if="c.has_key_code" :size="16" aria-label="Har nøglekode" />
          <AppTag>{{ workLabel(c) }}</AppTag>
        </span>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.sheet {
  margin-bottom: 28px;
}

h2 {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
  font-size: 1.125rem;
  margin-bottom: 8px;
}

.num {
  display: inline-grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--accent);
  color: #fff;
  font-size: 0.85rem;
}

.count {
  font-size: 0.85rem;
  font-weight: 400;
}

.customers {
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 60px;
  border-bottom: 1px solid var(--line);
}

.mark {
  display: grid;
  place-items: center;
  width: 24px;
  color: #1e8e3e;
}

.mark.ikke_muligt {
  color: var(--danger);
}

.who {
  display: grid;
  flex: 1;
  padding: 8px 0;
  color: var(--ink);
  text-decoration: none;
}

/* Klarede kunder dæmpes, men ikke så meget, at de ikke kan læses udendørs (fund 48). */
.done .who strong {
  color: #3d4048;
  font-weight: 500;
}

.result {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--accent);
}

.tags {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--ink-2);
}
</style>
