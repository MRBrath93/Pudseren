<script setup>
// Side: Dagens rute (M0, M1 og "ingen sedler" i Figma).
// Før start ser medarbejderen dagens sedler i chefens rækkefølge og en stor "Start ruten"-knap,
// ligesom når hun får sedlerne i hånden. Når hun er i gang, viser listen, hvem der er klaret.
import { computed, onMounted } from 'vue';
import { Check, KeyRound, X } from '@lucide/vue';
import { RESULT_TEXT, useToday, workLabel } from '../composables/useToday.js';
import InstallHint from '../components/molecules/InstallHint.vue';

const today = useToday();
onMounted(today.load);

const started = computed(() => today.done.value > 0);
const finished = computed(() => today.total.value > 0 && today.done.value === today.total.value);
const longDate = new Date().toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'long' });
// "lørdag 28. november" → "Lørdag 28. november" (kun første bogstav stort).
const dateText = longDate[0].toUpperCase() + longDate.slice(1);

function keyCount(sheet) {
  return sheet.customers.filter((c) => c.has_key_code).length;
}
</script>

<template>
  <p v-if="!today.loaded.value" class="muted">Henter dagens rute …</p>
  <p v-else-if="today.error.value" class="error" role="alert">{{ today.error.value }}</p>

  <!-- Ingen sedler: ellers ligner det, at appen ikke virker. -->
  <section v-else-if="today.total.value === 0" class="empty">
    <h1>Ingen arbejdssedler i dag.</h1>
    <p class="muted">Chefen har ikke givet dig nogen sedler i dag. Spørg ham, hvis du havde ventet nogen.</p>
  </section>

  <template v-else>
    <InstallHint />
    <p class="muted date">{{ dateText }}</p>

    <div class="progress" :aria-label="`${today.done.value} af ${today.total.value} kunder er klaret`">
      <span :style="{ width: `${(today.done.value / today.total.value) * 100}%` }"></span>
    </div>
    <p class="muted small">{{ today.done.value }} af {{ today.total.value }} klaret</p>

    <section v-for="(sheet, i) in today.sheets.value" :key="sheet.assignment_id" class="sheet">
      <h2>
        <span class="num">{{ i + 1 }}</span>
        {{ sheet.name }}
        <span class="muted count">
          {{ sheet.customers.length }} kunder<template v-if="keyCount(sheet)"> · {{ keyCount(sheet) }} med nøglekode</template>
        </span>
      </h2>

      <ol class="customers">
        <li v-for="c in sheet.customers" :key="c.id" :class="{ done: c.visit_result }">
          <span class="mark" :class="c.visit_result" aria-hidden="true">
            <Check v-if="c.visit_result === 'pudset'" :size="18" />
            <X v-else-if="c.visit_result === 'ikke_muligt'" :size="18" />
            <Check v-else-if="c.visit_result === 'delvist'" :size="18" />
          </span>
          <RouterLink :to="`/dagens-rute/kunde/${c.id}`" class="who">
            <strong>{{ c.name }}</strong>
            <span class="muted">{{ c.address }}</span>
            <span v-if="c.visit_result" class="result">{{ RESULT_TEXT[c.visit_result] }}</span>
          </RouterLink>
          <span class="tags">
            <KeyRound v-if="c.has_key_code" :size="16" aria-label="Har nøglekode" />
            <span class="tag">{{ workLabel(c) }}</span>
          </span>
        </li>
      </ol>
    </section>

    <div class="bottom">
      <p v-if="finished" class="finished">Dagens rute er færdig. Godt arbejde.</p>
      <RouterLink v-else-if="today.next.value" :to="`/dagens-rute/kunde/${today.next.value.id}`" class="btn btn-primary btn-large start">
        {{ started ? 'Fortsæt ruten' : 'Start ruten' }}
      </RouterLink>
    </div>
  </template>
</template>

<style scoped>
h1 {
  font-size: 2rem;
}

.empty {
  padding-top: 48px;
}

.date {
  margin: 0 0 12px;
}

.progress {
  height: 8px;
  border-radius: 4px;
  background: var(--soft);
  overflow: hidden;
}

.progress span {
  display: block;
  height: 100%;
  background: var(--accent);
  transition: width 0.3s ease-out;
}

.small {
  font-size: 0.85rem;
  margin: 6px 0 24px;
}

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

.customers li {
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

.tag {
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--accent-container);
  color: var(--accent);
  font-size: 0.75rem;
  white-space: nowrap;
}

.bottom {
  position: sticky;
  bottom: 0;
  padding: 16px 0 calc(8px + env(safe-area-inset-bottom));
  background: linear-gradient(to top, var(--bg) 70%, transparent);
}

.start {
  width: 100%;
}

.finished {
  margin: 0;
  padding: 16px;
  border-radius: 12px;
  background: #e6f4ea;
  color: #1e6b34;
  font-weight: 600;
  text-align: center;
}
</style>
