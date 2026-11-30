<script setup>
// Side: Kunden (M2, M2b, M3 og M5 i Figma). Én kunde ad gangen med tre knapper (VisitActions):
//   Pudset       stor, nederst, hvor tommelfingeren er
//   Ikke hjemme  serveren regner selv ud, hvad det betyder ud fra ude/inde
//   Ikke muligt  åbner et ark med grunde, så chefen ved hvorfor uden at hun skal ringe
// Efter en registrering går siden videre til næste kunde, og en besked med "Fortryd" står i 10 sekunder.
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ChevronLeft } from '@lucide/vue';
import { PhCheck, PhKey, PhLock } from '@phosphor-icons/vue';
import { RESULT_TEXT, useToday } from '../composables/useToday.js';
import { workLabel } from '../lib/customers.js';
import AppTag from '../components/atoms/AppTag.vue';
import ProgressBar from '../components/atoms/ProgressBar.vue';
import BottomSheet from '../components/molecules/BottomSheet.vue';
import UndoToast from '../components/molecules/UndoToast.vue';
import VisitActions from '../components/organisms/VisitActions.vue';

const route = useRoute();
const router = useRouter();
const today = useToday();

if (!today.loaded.value) today.load();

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

const busy = ref(false);
const error = ref('');

// ════════ Registrér ════════
// Knapperne er låst et halvt sekund efter et tryk, så et hurtigt dobbelttryk ikke også registrerer næste kunde.
const locked = ref(false);
const undo = ref(null); // { stop, text }

// "Camilla Holst er markeret som pudset" (M5 i Figma).
function undoText(customer, result) {
  // Det mest sandsynlige først: pudset.
  if (result === 'pudset') return `${customer.name} er markeret som pudset`;
  if (result === 'delvist') return `${customer.name}: ude pudset, inde mangler`;
  return `${customer.name} er markeret som ikke muligt`;
}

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
    const next = today.next.value;
    router.replace(next ? `/dagens-rute/kunde/${next.id}` : '/dagens-rute');
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
    setTimeout(() => (locked.value = false), 500);
  }
}

async function undoLast() {
  const registered = undo.value.stop;
  undo.value = null;
  await today.undo(registered);
  router.replace(`/dagens-rute/kunde/${registered.id}`);
}

// ════════ Ikke muligt: vælg en grund (M2b) ════════
const REASONS = [
  { value: 'ingen_adgang', title: 'Ingen adgang', text: 'Fx låst port eller bil foran indkørslen' },
  { value: 'andet', title: 'Andet', text: '' },
];
const reasonOpen = ref(false);
const reason = ref('ingen_adgang');
const reasonText = ref('');

function openReason() {
  reason.value = 'ingen_adgang';
  reasonText.value = '';
  reasonOpen.value = true;
}

function submitReason() {
  const text = reasonText.value.trim();
  register('ikke_muligt', { reason: reason.value, ...(text ? { reason_text: text } : {}) });
}

// ════════ Nøglekode (M3) ════════
// Først et ark, der fortæller, at visningen logges. Så åbner koden på sin egen side (M4).
// confirmed sendes med i historikken, så siden med koden ved, at hun har bekræftet.
const codeConfirm = ref(false);

function showCode() {
  codeConfirm.value = false;
  router.push({ path: `/dagens-rute/kunde/${stop.value.id}/noeglekode`, state: { confirmed: true } });
}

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
      @done="register('pudset')"
      @not-home="register('ikke_hjemme')"
      @not-possible="openReason"
    >
      <UndoToast v-if="undo" :key="undo.text" :text="undo.text" @undo="undoLast" @expire="undo = null" />
    </VisitActions>
  </article>

  <BottomSheet v-if="reasonOpen" :title="`Hvorfor kunne ${stop?.name} ikke tages?`" @close="reasonOpen = false">
    <form class="reasons" @submit.prevent="submitReason">
      <p class="muted small">Chefen får besked, så kunden kan placeres på en ny seddel.</p>
      <label v-for="r in REASONS" :key="r.value" class="choice" :class="{ chosen: reason === r.value }">
        <input v-model="reason" type="radio" name="reason" :value="r.value" />
        <span>
          <strong>{{ r.title }}</strong>
          <span v-if="r.text" class="muted small">{{ r.text }}</span>
        </span>
      </label>
      <!-- Ved "Andet" skal hun skrive, hvad der skete. Ellers er noten valgfri. -->
      <div class="field">
        <label for="reason-text" class="visually-hidden">Note til chefen</label>
        <input
          id="reason-text"
          v-model="reasonText"
          maxlength="300"
          :required="reason === 'andet'"
          :placeholder="reason === 'andet' ? 'Skriv kort, hvad der skete' : 'Note til chefen (valgfri)'"
        />
      </div>
      <button class="btn btn-large danger" type="submit" :disabled="busy">Registrér som ikke muligt</button>
    </form>
  </BottomSheet>

  <BottomSheet v-if="codeConfirm" center :title="`Vis nøglekoden til ${stop?.name}?`" @close="codeConfirm = false">
    <template #icon>
      <span class="lock" aria-hidden="true"><PhLock weight="duotone" :size="28" /></span>
    </template>
    <p class="muted">Koden vises i 20 sekunder. Visningen bliver logget, så chefen kan se, hvem der har set den og hvornår.</p>
    <button class="btn btn-primary btn-large" type="button" @click="showCode">Vis nøglekode</button>
  </BottomSheet>
</template>

<style scoped>
/* En kolonne, der fylder skærmen, så knapperne (margin-top: auto i VisitActions) står nederst. */
.visit {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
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
  font-size: 0.85rem;
}

.where {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 8px;
  color: var(--accent);
  font-size: 0.9rem;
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
  gap: 8px;
}

.key {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 16px;
  border: 0;
  border-radius: 999px;
  background: #124b64;
  background: linear-gradient(135deg in oklch, #246582, #013346);
  color: #fff;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.note {
  margin: 0;
  padding: 16px 0;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  font-size: 1.05rem;
}

.next {
  margin: 0;
  font-size: 0.9rem;
}

.reasons {
  display: grid;
  gap: 12px;
}

.reasons p {
  margin: 0;
}

.choice {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 60px;
  padding: 12px 16px;
  border: 1px solid var(--outline);
  border-radius: 14px;
  cursor: pointer;
}

.choice > span {
  display: grid;
}

.choice.chosen {
  border-color: var(--accent);
  background: var(--accent-container);
}

.choice input {
  width: 22px;
  height: 22px;
  accent-color: var(--accent);
}

.reasons input:not([type]) {
  width: 100%;
  min-height: 52px;
  padding: 0 16px;
  border: 0;
  border-radius: 12px;
  background: var(--soft);
  font: inherit;
}

/* Rød, fordi "ikke muligt" betyder, at kunden skal flyttes til en ny seddel. */
.danger {
  border: 0;
  border-radius: 16px;
  background: #b3261e;
  color: #fff;
}

.danger:hover {
  background: #8c1d18;
}

.lock {
  display: grid;
  place-items: center;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: #124b64;
  background: linear-gradient(135deg in oklch, #246582, #013346);
  color: #fff;
}
</style>
