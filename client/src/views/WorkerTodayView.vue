<script setup>
// Side: Dagens rute (M0, M1 og M-tom i Figma).
// M0: før start ser medarbejderen dagens sedler i chefens rækkefølge med det, hun skal vide på
// forhånd, og en stor "Start ruten"-knap, ligesom når hun får sedlerne i hånden.
// M1: når hun er i gang, er sedlen med den næste kunde åben, og de andre er lukket.
import { computed, onMounted, ref } from 'vue';
import { PhCalendarBlank } from '@phosphor-icons/vue';
import { useToday } from '../composables/useToday.js';
import { count, longDate, todayIso } from '../lib/months.js';
import AppButton from '../components/atoms/AppButton.vue';
import ProgressBar from '../components/atoms/ProgressBar.vue';
import InstallHint from '../components/molecules/InstallHint.vue';
import RouteSheet from '../components/organisms/RouteSheet.vue';

// Hent dagens rute, når siden åbnes.
const today = useToday();
onMounted(today.load);

const dateText = longDate(todayIso()); // fx "Mandag 23. november"
// Ruten er startet, når hun har trykket ved den første kunde.
const started = computed(() => today.done.value > 0);
// Alle kunder er klaret.
const finished = computed(() => today.total.value > 0 && today.done.value === today.total.value);

// ════════ Hvilken seddel er åben ════════
// Sedlen med den næste kunde, medmindre hun selv har trykket på en anden.
const chosen = ref(null); // den seddel, hun selv har trykket på, eller null
const openId = computed(() => chosen.value ?? today.next.value?.sheet.assignment_id ?? null);

// Åbner eller lukker en seddel i listen. -1 betyder, at medarbejderen selv har lukket alle.
function toggle(sheet) {
  chosen.value = openId.value === sheet.assignment_id ? -1 : sheet.assignment_id;
}

// Før dagen er startet, vises sedlerne som oversigt. Bagefter er kun den valgte åben.
function modeFor(sheet) {
  if (!started.value) return 'summary';
  return sheet.assignment_id === openId.value ? 'open' : 'closed';
}
</script>

<template>
  <p v-if="!today.loaded.value" class="muted">Henter dagens rute …</p>
  <p v-else-if="today.error.value" class="error" role="alert">{{ today.error.value }}</p>

  <!-- Ingen sedler: ellers ligner det, at appen ikke virker. -->
  <template v-else-if="today.total.value === 0">
    <p class="muted line">{{ dateText }}</p>
    <section class="empty">
      <PhCalendarBlank :size="32" aria-hidden="true" />
      <h2>Ingen arbejdssedler i dag</h2>
      <p class="muted">Chefen har ikke tildelt dig nogen sedler i dag. Når han godkender et rul, dukker de op her.</p>
    </section>
  </template>

  <template v-else>
    <InstallHint />

    <p v-if="!started" class="muted line">
      {{ dateText }} · {{ count(today.sheets.value.length, 'arbejdsseddel', 'arbejdssedler') }} ·
      <!-- Antallet med fed, så det ikke overses (brugertest, medarbejderen). -->
      <strong class="total">{{ count(today.total.value, 'kunde', 'kunder') }}</strong>
    </p>
    <template v-else>
      <ProgressBar :value="today.done.value" :max="today.total.value" :height="6" :label="`${today.done.value} af ${today.total.value} kunder er klaret`" />
      <p class="muted line small">
        {{ today.done.value }} af {{ today.total.value }} klaret · {{ count(today.sheets.value.length, 'arbejdsseddel', 'arbejdssedler') }}
      </p>
    </template>

    <RouteSheet
      v-for="(sheet, i) in today.sheets.value"
      :key="sheet.assignment_id"
      :sheet="sheet"
      :number="i + 1"
      :mode="modeFor(sheet)"
      @toggle="toggle(sheet)"
    />

    <div class="bottom">
      <p v-if="!started" class="muted small hint">Sedlerne er i den rækkefølge, chefen har lagt dem.</p>
      <p v-if="finished" class="finished">Dagens rute er færdig. Godt arbejde.</p>
      <AppButton v-else-if="today.next.value" size="large" :to="`/dagens-rute/kunde/${today.next.value.id}`" class="start">
        {{ started ? 'Fortsæt ruten' : 'Start ruten' }}
      </AppButton>
    </div>
  </template>
</template>

<style scoped>
.line {
  margin: 0 0 var(--space-6);
}

.small {
  font-size: var(--text-md);
}

.line.small {
  margin-top: var(--space-2);
}

.empty {
  display: grid;
  justify-items: center;
  gap: var(--space-2);
  margin-top: var(--space-12);
  padding: var(--space-8) var(--space-6);
  border-radius: var(--radius-lg);
  background: var(--soft);
  text-align: center;
}

.empty h2 {
  font-size: var(--text-xl);
  font-weight: 600;
}

.empty p {
  margin: 0;
}

/* Knappen står nederst, hvor tommelfingeren er, og bliver der, når listen rulles. */
.bottom {
  position: sticky;
  bottom: 0;
  padding: var(--space-4) 0 calc(var(--space-2) + env(safe-area-inset-bottom));
  background: linear-gradient(to top, var(--bg) 80%, transparent);
}

.hint {
  margin: 0 0 var(--space-3);
}

.start {
  width: 100%;
  min-height: 64px;
  border-radius: var(--radius-lg);
  font-size: var(--text-xl);
}

.finished {
  margin: 0;
  padding: var(--space-4);
  border-radius: var(--radius-md);
  background: var(--done-container);
  color: var(--done-strong);
  font-weight: 600;
  text-align: center;
}
.total {
  font-weight: 700;
  color: var(--ink);
}
</style>
