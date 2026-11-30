<script setup>
// Side: Kunden (M2–M5 i Figma). Én kunde ad gangen med tre knapper (VisitActions):
//   Pudset       stor, nederst, hvor tommelfingeren er
//   Ikke hjemme  serveren regner selv ud, hvad det betyder ud fra ude/inde
//   Ikke muligt  åbner et ark med grunde, så chefen ved hvorfor uden at hun skal ringe
// Efter en registrering går siden videre til næste kunde, og en besked med "Fortryd" står i 10 sekunder.
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ChevronLeft } from '@lucide/vue';
import { PhCheck, PhLock, PhMapPin } from '@phosphor-icons/vue';
import { api } from '../api.js';
import { RESULT_TEXT, useToday } from '../composables/useToday.js';
import { workLabel } from '../lib/customers.js';
import AppTag from '../components/atoms/AppTag.vue';
import BottomSheet from '../components/molecules/BottomSheet.vue';
import KeyCodeReveal from '../components/molecules/KeyCodeReveal.vue';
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

const busy = ref(false);
const error = ref('');

// ════════ Registrér ════════
// Knapperne er låst et halvt sekund efter et tryk, så et hurtigt dobbelttryk ikke også registrerer næste kunde.
const locked = ref(false);
const undo = ref(null); // { stop, text }

async function register(action, reason = {}) {
  if (busy.value || locked.value) return;
  const current = stop.value;
  busy.value = true;
  locked.value = true;
  error.value = '';
  try {
    await today.register(current, action, reason);
    const saved = today.stops.value.find((s) => s.id === current.id);
    undo.value = { stop: current, text: `${current.name}: ${RESULT_TEXT[saved?.visit_result] ?? 'registreret'}` };
    reasonOpen.value = false;
    code.value = null;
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

// ════════ Ikke muligt: vælg en grund ════════
const reasonOpen = ref(false);
const reason = ref('');
const reasonText = ref('');

function openReason() {
  reason.value = '';
  reasonText.value = '';
  reasonOpen.value = true;
}

function submitReason() {
  register('ikke_muligt', { reason: reason.value, ...(reason.value === 'andet' ? { reason_text: reasonText.value } : {}) });
}

// ════════ Nøglekode ════════
// Først et ark, der fortæller, at visningen logges. Koden vises i 20 sekunder og skjules så igen.
const codeConfirm = ref(false);
const code = ref(null);

async function showCode() {
  codeConfirm.value = false;
  error.value = '';
  try {
    code.value = await api.get(`/route/customers/${stop.value.id}/key-code`);
  } catch (e) {
    error.value = e.message;
  }
}

// Skjul koden, hvis hun går videre til en anden kunde.
watch(() => route.params.id, () => (code.value = null));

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
    <RouterLink to="/dagens-rute" class="where">
      <ChevronLeft :size="16" aria-hidden="true" /> {{ stop.sheet.name }} · stop {{ stop.stop }} af {{ stop.stops }}
    </RouterLink>

    <h1>{{ stop.name }}</h1>
    <a :href="mapsLink" class="address" target="_blank" rel="noopener">
      <PhMapPin weight="duotone" :size="18" aria-hidden="true" /> {{ stop.address }}, {{ stop.postal_code }} {{ stop.city }}
    </a>

    <div class="chips">
      <button v-if="stop.has_key_code && !code" class="key" type="button" @click="codeConfirm = true">
        <PhLock weight="duotone" :size="16" aria-hidden="true" /> Vis nøglekode
      </button>
      <AppTag size="large">{{ workLabel(stop) }}</AppTag>
      <AppTag v-if="stop.visit_result" size="large" tone="done">
        <template #icon><PhCheck weight="duotone" :size="14" aria-hidden="true" /></template>{{ RESULT_TEXT[stop.visit_result] }}
      </AppTag>
    </div>

    <KeyCodeReveal v-if="code" dark :key-code="code.keyCode" :key-location="code.keyLocation" @hide="code = null" />

    <p v-if="stop.notes" class="note">{{ stop.notes }}</p>
    <p v-if="after" class="muted next">Næste: {{ after.name }}, {{ after.address }}</p>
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
      <label class="choice"><input v-model="reason" type="radio" value="ingen_adgang" /> Ingen adgang <span class="muted">fx låst port</span></label>
      <label class="choice"><input v-model="reason" type="radio" value="andet" /> Andet</label>
      <div v-if="reason === 'andet'" class="field">
        <label for="reason-text">Skriv kort, hvad der skete</label>
        <input id="reason-text" v-model="reasonText" maxlength="300" required />
      </div>
      <button class="btn btn-primary btn-large" type="submit" :disabled="!reason || busy">Registrér som ikke muligt</button>
    </form>
  </BottomSheet>

  <BottomSheet v-if="codeConfirm" :title="`Vis nøglekoden til ${stop?.name}?`" @close="codeConfirm = false">
    <p class="muted">Koden vises i 20 sekunder. Chefen kan se, hvem der har set den og hvornår.</p>
    <button class="btn btn-primary btn-large" type="button" @click="showCode">Vis nøglekode</button>
  </BottomSheet>
</template>

<style scoped>
.visit {
  display: grid;
  gap: 16px;
  min-height: calc(100dvh - 90px);
  align-content: start;
}

.where {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--accent);
  font-size: 0.9rem;
  font-weight: 600;
  text-decoration: none;
}

/* Navnet står stort, så det kan læses i farten. */
h1 {
  font-size: clamp(2.5rem, 13vw, 3.5rem);
  line-height: 1;
  overflow-wrap: anywhere;
}

.address {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--accent);
  font-size: 1.1rem;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.key {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 16px;
  border: 0;
  border-radius: 999px;
  background: var(--accent);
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
}

.reasons {
  display: grid;
  gap: 12px;
}

.choice {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 52px;
  padding: 0 16px;
  border: 1px solid var(--outline);
  border-radius: 12px;
  font-weight: 600;
}

.choice input {
  width: 20px;
  height: 20px;
  accent-color: var(--accent);
}

.choice .muted {
  font-weight: 400;
}
</style>
