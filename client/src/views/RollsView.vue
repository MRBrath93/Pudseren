<script setup>
// Side: Rul (C1 i Figma). Til venstre det store tal for det rul, der kører nu, og hvad der
// mangler i det næste rul. Til højre månedens rul som bunker.
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { useAuth } from '../composables/useAuth.js';
import { capitalize, dayRange, dayWord, longDate, mondayOf, monthName, periodFrom, periodQuery, todayIso } from '../lib/months.js';
import { problemSummary } from '../lib/problems.js';
import { rollName, withPhases } from '../lib/rolls.js';
import AppButton from '../components/atoms/AppButton.vue';
import PileCard from '../components/organisms/PileCard.vue';
import RollFocus from '../components/organisms/RollFocus.vue';
import NextRollAlert from '../components/organisms/NextRollAlert.vue';
import RollProgress from '../components/molecules/RollProgress.vue';
import PeriodNav from '../components/molecules/PeriodNav.vue';
import StatusLine from '../components/molecules/StatusLine.vue';

const route = useRoute();
const router = useRouter();
// Tallet ruller kun op lige efter login (som kodelåsen på log ind-knappen).
const intro = useAuth().takeJustLoggedIn();
const today = todayIso();

// Måneden står i adressen, fx /rul?year=2026&month=11. Uden den bruges denne måned.
const period = computed(() => periodFrom(route.query));
const rolls = ref([]); // månedens rul
const nextMonthRolls = ref([]); // næste måneds rul, når vi er sidst på måneden
const loading = ref(true);
const error = ref('');

// Henter månedens rul til bunkerne.
async function load() {
  loading.value = true;
  error.value = '';
  try {
    const data = await api.get(`/rolls?${periodQuery(period.value)}`);
    rolls.value = withPhases(data.rolls, today);
    // Sidst på måneden er det næste rul i næste måned. Så hentes den måned også,
    // så den gule boks kan vise det, der mangler i fx 1. rul i december.
    nextMonthRolls.value = [];
    if (!rolls.value.some((r) => r.phase === 'naeste') && today.startsWith(periodMonth(period.value))) {
      const after = await api.get(`/rolls?${periodQuery(nextMonth(period.value))}`);
      nextMonthRolls.value = withPhases(after.rolls, today);
    }
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}
// Hent rullene, når siden åbnes, og igen, når chefen skifter måned.
watch(period, load, { immediate: true });

// Alle kunder, der skal pudses i måneden. Vises, når der ikke kører et rul lige nu.
const total = computed(() => {
  let sum = 0;
  for (const r of rolls.value) sum += r.customers;
  return sum;
});
// Det rul, der kører i dag. Det er det store tal øverst.
const current = computed(() => rolls.value.find((r) => r.phase === 'nu') ?? null);
// Den gule boks handler om det næste rul, så længe det ikke er godkendt.
const next = computed(() => [...rolls.value, ...nextMonthRolls.value]
  .find((r) => r.phase === 'naeste' && !r.approved_at) ?? null);
// Den gule boks skal pege på den måned, rullet ligger i.
const nextPeriod = computed(() => (nextMonthRolls.value.includes(next.value) ? nextMonth(period.value) : period.value));

// "2026-11" til at se, om måneden er den, vi er i nu.
function periodMonth({ year, month }) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

// Forrige eller næste måned. Januar → december året før og omvendt.
function stepMonth({ year, month }, step) {
  month += step;
  if (month === 0) { month = 12; year -= 1; }
  if (month === 13) { month = 1; year += 1; }
  return { year, month };
}

// Måneden efter, fx til at vise det næste rul i slutningen af måneden.
function nextMonth(p) {
  return stepMonth(p, 1);
}

// Pilene i toppen skifter måned. Måneden står i adressen, så siden kan genindlæses.
function goMonth(step) {
  router.push({ path: '/rul', query: stepMonth(period.value, step) });
}

// ════════ Teksterne på bunkerne ════════
// Øverst på bunken står, hvor rullet er: færdigt, i gang, næste eller senere.
function label(roll) {
  // Det mest sandsynlige først: et rul, der er færdigt. Hen over måneden er de fleste rul det.
  switch (roll.phase) {
    case 'faerdig':
      return roll.visited === roll.customers ? 'Færdig' : 'Slut';
    case 'nu':
      return `I gang · slutter ${dayWord(roll.to, today)}`;
    case 'naeste':
      return 'Næste';
    default: // senere
      return 'Senere';
  }
}

// Rullet er i gang eller færdigt.
function started(roll) {
  return roll.phase === 'faerdig' || roll.phase === 'nu';
}

// Bunden af bunken: det, chefen skal gøre noget ved, eller at alt er i orden.
function lines(roll) {
  const missing = roll.customers - roll.visited;
  // Det mest sandsynlige først: et rul, der ikke er startet.
  if (!started(roll)) {
    if (roll.approved_at) return [{ tone: 'ok', text: 'Godkendt · sedlerne er sendt' }];
    if (!roll.problems.length) return [{ tone: 'ok', text: 'Klar til at blive godkendt' }];
    const summary = problemSummary(roll.problems);
    const result = [];
    if (summary.unplaced) result.push({ tone: 'warn', text: `${summary.unplaced} ${summary.unplaced === 1 ? 'kunde' : 'kunder'} mangler arbejdsseddel` });
    if (summary.unassigned) result.push({ tone: 'warn', text: `${summary.unassigned} ${summary.unassigned === 1 ? 'arbejdsseddel' : 'arbejdssedler'} mangler medarbejder og dag` });
    return result;
  }
  if (missing === 0) return [{ tone: 'ok', text: 'Alle pudset' }];
  const who = `${missing} ${missing === 1 ? 'kunde' : 'kunder'}`;
  if (roll.phase === 'nu') return [{ tone: 'info', text: `${who} mangler at blive pudset` }];
  return [{ tone: 'warn', text: `${who} blev ikke pudset` }];
}
</script>

<template>
  <div class="page">
    <header class="top">
      <p class="muted">{{ longDate(today) }}</p>
      <AppButton variant="outlined" :to="{ path: '/uge', query: { from: mondayOf(today) } }">Se ugeoversigt</AppButton>
    </header>

    <p v-if="loading" class="muted">Henter rul …</p>
    <p v-else-if="error" class="error" role="alert">{{ error }}</p>

    <div v-else class="columns">
      <div class="left">
        <RollFocus
          :current="current"
          :total="total"
          :rolls="rolls.length"
          :month="period.month"
          :today="today"
          :intro="intro"
        />
        <NextRollAlert v-if="next" :roll="next" :period="nextPeriod" :today="today" />
      </div>

      <section class="right" aria-labelledby="rolls-title">
        <div class="heading">
          <h2 id="rolls-title">Rul i {{ monthName(period.month) }}</h2>
          <PeriodNav :label="`${capitalize(monthName(period.month))} ${period.year}`" unit="måned" @step="goMonth" />
        </div>

        <p v-if="rolls.length === 0" class="muted">Ingen kunder skal pudses i {{ monthName(period.month) }}.</p>

        <ul v-else class="grid">
          <li v-for="roll in rolls" :key="roll.roll">
            <PileCard
              :to="`/rul/${roll.roll}?${periodQuery(period)}`"
              :number="rollName(roll.roll)"
              :title="dayRange(roll.from, roll.to)"
              :current="roll.phase === 'nu'"
            >
              <RollProgress
                :total="roll.customers"
                :label="label(roll)"
                :started="started(roll)"
                :value="started(roll) ? roll.visited : roll.customers - roll.unplaced"
              />
              <template #status>
                <StatusLine v-for="line in lines(roll)" :key="line.text" :tone="line.tone">{{ line.text }}</StatusLine>
              </template>
            </PileCard>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<style scoped>
.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  margin-bottom: 40px;
}

.top p {
  margin: 0;
}

.top .btn {
  white-space: nowrap;
}

/* To kolonner på en computer, én under den anden på en smal skærm. */
.columns {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--space-16);
}

.left {
  display: grid;
  align-content: start;
  gap: var(--space-16);
}

.heading {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-4);
}

.heading h2 {
  font-size: var(--text-xl);
  font-weight: 600;
}

.heading :deep(.nav) {
  margin: 0;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

@media (max-width: 1100px) {
  .columns {
    grid-template-columns: 1fr;
  }
}
</style>
