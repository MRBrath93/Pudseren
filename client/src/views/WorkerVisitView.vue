<script setup>
// Side: Kunden (M2, M2b, M3 og M5 i Figma). Én kunde ad gangen med tre knapper (VisitActions):
//   Pudset       stor, nederst, hvor tommelfingeren er
//   Kun ude /    kun når kunden også skal have inde. Teksten passer til kunden (se VisitActions).
//   Ikke hjemme
//   Ikke muligt  åbner et ark med grunde, så chefen ved hvorfor uden at hun skal ringe
// Efter en registrering går siden videre til næste kunde, og en besked med "Fortryd" står i 10 sekunder.
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ChevronLeft } from '@lucide/vue';
import { PhCheck, PhKey } from '@phosphor-icons/vue';
import { RESULT_TEXT, useToday } from '../composables/useToday.js';
import { workLabel } from '../lib/customers.js';
import AppTag from '../components/atoms/AppTag.vue';
import ProgressBar from '../components/atoms/ProgressBar.vue';
import UndoToast from '../components/molecules/UndoToast.vue';
import VisitActions from '../components/organisms/VisitActions.vue';
import NotPossibleSheet from '../components/organisms/NotPossibleSheet.vue';
import KeyCodeConfirmSheet from '../components/organisms/KeyCodeConfirmSheet.vue';

const route = useRoute();
const router = useRouter();
const today = useToday();

// Er dagens rute ikke hentet endnu, fx efter en genindlæsning, hentes den nu.
if (!today.loaded.value) today.load();

// Kunden, der står i adressen, fx /dagens-rute/kunde/12.
const stop = computed(() => today.stops.value.find((s) => s.id === Number(route.params.id)) ?? null);
// Den kunde, der kommer efter denne på ruten, til linjen "Næste: …".
const after = computed(() => {
  const list = today.stops.value;
  const index = list.findIndex((s) => s.id === stop.value?.id);
  return list.slice(index + 1).find((s) => !s.visit_result) ?? null;
});
// Ligger næste kunde på en anden seddel, står sedlens navn med, fx "Næste: Flauenskjold 1 · Erik Nørgaard".
const afterText = computed(() => {
  if (!after.value) return '';
  const who = `${after.value.name}, ${after.value.address}`;
  return after.value.sheet.assignment_id === stop.value.sheet.assignment_id ? who : `${after.value.sheet.name} · ${who}`;
});

const busy = ref(false); // true, mens trykket gemmes
const error = ref('');

// ════════ Registrér ════════
// Knapperne er låst et halvt sekund efter et tryk, så et hurtigt dobbelttryk ikke også registrerer næste kunde.
const locked = ref(false);
const undo = ref(null); // kunden og teksten til beskeden "Fortryd", eller null

// Teksten i beskeden efter et tryk, fx "Camilla Holst er markeret som pudset" (M5 i Figma).
function undoText(customer, result) {
  switch (result) {
    // Det mest sandsynlige først: pudset.
    case 'pudset':
      return `${customer.name} er markeret som pudset`;
    case 'delvist':
      return `${customer.name}: ude pudset, inde mangler`;
    default: // ikke_muligt
      return `${customer.name} er markeret som ikke muligt`;
  }
}

// Registrerer besøget og går videre til næste kunde. Låst, mens det gemmes, så et dobbelttryk ikke tæller to gange.
async function register(action, reason = {}) {
  if (busy.value || locked.value) return;
  const current = stop.value;
  busy.value = true;
  locked.value = true;
  error.value = '';
  try {
    await today.register(current, action, reason);
    const saved = today.stops.value.find((s) => s.id === current.id);
    undo.value = { stop: current, text: undoText(current, saved?.visit_result) };
    reasonOpen.value = false;
    // Videre til næste kunde, der ikke er klaret. Er alle klaret, tilbage til dagens rute.
    const next = today.next.value;
    router.replace(next ? `/dagens-rute/kunde/${next.id}` : '/dagens-rute');
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
    setTimeout(() => (locked.value = false), 500); // knapperne virker igen efter et halvt sekund
  }
}

// Fortryd det sidste tryk inden for 10 sekunder og gå tilbage til kunden.
async function undoLast() {
  const registered = undo.value.stop;
  undo.value = null;
  await today.undo(registered);
  router.replace(`/dagens-rute/kunde/${registered.id}`);
}

// ════════ Ikke muligt: grunden vælges i arket (NotPossibleSheet, M2b) ════════
const reasonOpen = ref(false);

// "Ikke muligt" åbner arket, hvor medarbejderen vælger en grund.
function openReason() {
  reasonOpen.value = true;
}

// ════════ Nøglekode (M3) ════════
// Først et ark, der fortæller, at visningen logges. Så åbner koden på sin egen side (M4).
// Siden med koden får besked med, så den ved, at hun har bekræftet.
const codeConfirm = ref(false); // true, mens arket "Vis nøglekoden" er åbent

// Medarbejderen har bekræftet, så nøglekoden åbnes. Siden får besked om, at hun har bekræftet.
function showCode() {
  codeConfirm.value = false;
  router.push({ path: `/dagens-rute/kunde/${stop.value.id}/noeglekode`, state: { confirmed: true } });
}

// Adressen som link til kortet på telefonen, så hun kan få vej.
const mapsLink = computed(() =>
  stop.value ? `https://maps.apple.com/?q=${encodeURIComponent(`${stop.value.address}, ${stop.value.postal_code} ${stop.value.city}`)}` : '',
);
</script>

<template>
  <p v-if="!today.loaded.value" class="muted">Henter kunden …</p>
  <p v-else-if="!stop" class="muted">
    Kunden står ikke på dine sedler i dag. <RouterLink to="/dagens-rute">Tilbage til dagens rute</RouterLink>
  </p>

  <article v-else class="visit">
    <div class="progress">
      <ProgressBar :value="today.done.value" :max="today.total.value" :height="6" :label="`${today.done.value} af ${today.total.value} kunder er klaret`" />
      <p class="muted small">{{ today.done.value }} af {{ today.total.value }} klaret</p>
    </div>

    <RouterLink to="/dagens-rute" class="where">
      <ChevronLeft :size="16" aria-hidden="true" /> {{ stop.sheet.name }} · stop {{ stop.stop }} af {{ stop.stops }}
    </RouterLink>

    <h1>{{ stop.name }}</h1>
    <a :href="mapsLink" class="address" target="_blank" rel="noopener">{{ stop.address }}, {{ stop.postal_code }} {{ stop.city }}</a>

    <div class="chips">
      <button v-if="stop.has_key_code" class="key" type="button" @click="codeConfirm = true">
        <PhKey weight="duotone" :size="18" aria-hidden="true" /> Vis nøglekode
      </button>
      <AppTag size="large" :tone="stop.outside && stop.inside ? 'soft' : 'grey'">{{ workLabel(stop) }}</AppTag>
      <AppTag v-if="stop.visit_result" size="large" tone="done">
        <template #icon><PhCheck weight="bold" :size="14" aria-hidden="true" /></template>{{ RESULT_TEXT[stop.visit_result] }}
      </AppTag>
    </div>

    <p v-if="stop.notes" class="note">{{ stop.notes }}</p>
    <p v-if="after" class="muted next">Næste: {{ afterText }}</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <VisitActions
      :disabled="busy || locked"
      :outside="stop.outside"
      :inside="stop.inside"
      @done="register('pudset')"
      @not-home="register('ikke_hjemme')"
      @not-possible="openReason"
    >
      <UndoToast v-if="undo" :key="undo.text" :text="undo.text" @undo="undoLast" @expire="undo = null" />
    </VisitActions>
  </article>

  <NotPossibleSheet v-if="reasonOpen" :name="stop?.name ?? ''" :busy="busy" @submit="(r) => register('ikke_muligt', r)" @close="reasonOpen = false" />
  <KeyCodeConfirmSheet v-if="codeConfirm" :name="stop?.name ?? ''" @confirm="showCode" @close="codeConfirm = false" />
</template>

<style scoped>
/* En kolonne, der fylder skærmen, så knapperne (margin-top: auto i VisitActions) står nederst. */
.visit {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-4);
  min-height: calc(100dvh - 190px);
}

.visit > .progress,
.visit > .actions {
  align-self: stretch;
}

.progress p {
  margin: 6px 0 0;
}

.small {
  font-size: var(--text-md);
}

.where {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  margin-top: var(--space-2);
  color: var(--accent);
  font-size: var(--text-md);
  font-weight: 600;
  text-decoration: none;
}

/* Navnet står stort, så det kan læses i farten. */
h1 {
  margin-top: -8px;
  font-size: clamp(3rem, 16vw, 4.25rem);
  line-height: 0.95;
  letter-spacing: -0.03em;
  overflow-wrap: anywhere;
}

/* Adressen åbner kortet på telefonen. Understreget, så den ligner et link. */
.address {
  color: var(--accent);
  font-size: 1.15rem;
  text-underline-offset: 3px;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.key {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: 40px;
  padding: 0 var(--space-4);
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--accent-flat);
  background: var(--accent-gradient);
  color: var(--on-accent);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.note {
  margin: 0;
  padding: var(--space-4) 0;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  font-size: var(--text-base);
}

.next {
  margin: 0;
  font-size: var(--text-md);
}
</style>
