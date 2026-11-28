<script setup>
// Side: Kunden (M2–M5 i Figma). Én kunde ad gangen med tre knapper:
//   Pudset       stor, nederst, hvor tommelfingeren er
//   Ikke hjemme  serveren regner selv ud, hvad det betyder ud fra ude/inde
//   Ikke muligt  åbner et ark med grunde, så chefen ved hvorfor uden at hun skal ringe
// Efter en registrering går siden videre til næste kunde, og en besked med "Fortryd" står i 10 sekunder.
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Check, ChevronLeft, KeyRound, Lock, MapPin, Phone } from '@lucide/vue';
import { api } from '../api.js';
import { RESULT_TEXT, useToday, workLabel } from '../composables/useToday.js';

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

// ════════ Fortryd ════════
// Beskeden står i 10 sekunder. Knapperne er låst et halvt sekund efter et tryk, så et hurtigt
// dobbelttryk ikke kommer til at registrere den næste kunde også.
const undoStop = ref(null);
const undoText = ref('');
const undoLeft = ref(0);
const locked = ref(false);
let undoTimer = null;

function showUndo(registered, text) {
  clearInterval(undoTimer);
  undoStop.value = registered;
  undoText.value = text;
  undoLeft.value = 10;
  undoTimer = setInterval(() => {
    undoLeft.value -= 1;
    if (undoLeft.value <= 0) {
      clearInterval(undoTimer);
      undoStop.value = null;
    }
  }, 1000);
}

async function undo() {
  const registered = undoStop.value;
  clearInterval(undoTimer);
  undoStop.value = null;
  await today.undo(registered);
  router.replace(`/dagens-rute/kunde/${registered.id}`);
}

onBeforeUnmount(() => {
  clearInterval(undoTimer);
  clearInterval(codeTimer);
});

// ════════ Registrér ════════
async function register(action, reason = {}) {
  if (busy.value || locked.value) return;
  const current = stop.value;
  busy.value = true;
  locked.value = true;
  error.value = '';
  try {
    await today.register(current, action, reason);
    const saved = today.stops.value.find((s) => s.id === current.id);
    showUndo(current, `${current.name}: ${RESULT_TEXT[saved?.visit_result] ?? 'registreret'}`);
    reasonOpen.value = false;
    hideCode();
    const next = today.next.value;
    router.replace(next ? `/dagens-rute/kunde/${next.id}` : '/dagens-rute');
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
    setTimeout(() => (locked.value = false), 500);
  }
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
const codeLeft = ref(0);
let codeTimer = null;

async function showCode() {
  codeConfirm.value = false;
  error.value = '';
  try {
    code.value = await api.get(`/route/customers/${stop.value.id}/key-code`);
    codeLeft.value = 20;
    clearInterval(codeTimer);
    codeTimer = setInterval(() => {
      codeLeft.value -= 1;
      if (codeLeft.value <= 0) hideCode();
    }, 1000);
  } catch (e) {
    error.value = e.message;
  }
}

function hideCode() {
  clearInterval(codeTimer);
  code.value = null;
}

// Skjul koden, hvis hun går videre til en anden kunde.
watch(() => route.params.id, hideCode);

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
      <MapPin :size="18" aria-hidden="true" /> {{ stop.address }}, {{ stop.postal_code }} {{ stop.city }}
    </a>

    <div class="chips">
      <button v-if="stop.has_key_code && !code" class="key" type="button" @click="codeConfirm = true">
        <Lock :size="16" aria-hidden="true" /> Vis nøglekode
      </button>
      <span class="tag">{{ workLabel(stop) }}</span>
      <span v-if="stop.visit_result" class="tag done"><Check :size="14" aria-hidden="true" /> {{ RESULT_TEXT[stop.visit_result] }}</span>
    </div>

    <section v-if="code" class="code" aria-live="polite">
      <p class="code-label"><KeyRound :size="16" aria-hidden="true" /> Nøglekode</p>
      <p class="code-value">{{ code.keyCode || '–' }}</p>
      <p v-if="code.keyLocation" class="code-where">Nøglen ligger: {{ code.keyLocation }}</p>
      <p class="muted small">Skjules om {{ codeLeft }} sek. · Visningen er logget.</p>
      <button class="btn" type="button" @click="hideCode">Skjul</button>
    </section>

    <p v-if="stop.notes" class="note">{{ stop.notes }}</p>
    <p v-if="after" class="muted next">Næste: {{ after.name }}, {{ after.address }}</p>

    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <div class="bottom">
      <div v-if="undoStop" class="toast" role="status">
        <span>{{ undoText }}</span>
        <button type="button" class="undo" @click="undo">Fortryd ({{ undoLeft }})</button>
      </div>
      <button class="btn btn-primary btn-large done-btn" type="button" :disabled="busy || locked" @click="register('pudset')">
        <Check :size="22" aria-hidden="true" /> Pudset
      </button>
      <div class="two">
        <button class="btn btn-large" type="button" :disabled="busy || locked" @click="register('ikke_hjemme')">Ikke hjemme</button>
        <button class="btn btn-large danger" type="button" :disabled="busy || locked" @click="openReason">Ikke muligt</button>
      </div>
    </div>
  </article>

  <!-- Ark: grunden til "Ikke muligt". -->
  <div v-if="reasonOpen" class="scrim" @click.self="reasonOpen = false">
    <form class="sheet" @submit.prevent="submitReason">
      <span class="handle" aria-hidden="true"></span>
      <h2>Hvorfor kunne {{ stop?.name }} ikke tages?</h2>
      <label class="choice"><input v-model="reason" type="radio" value="ingen_adgang" /> Ingen adgang <span class="muted">fx låst port</span></label>
      <label class="choice"><input v-model="reason" type="radio" value="andet" /> Andet</label>
      <div v-if="reason === 'andet'" class="field">
        <label for="reason-text">Skriv kort, hvad der skete</label>
        <input id="reason-text" v-model="reasonText" maxlength="300" required />
      </div>
      <button class="btn btn-primary btn-large" type="submit" :disabled="!reason || busy">Registrér som ikke muligt</button>
      <button class="btn btn-text" type="button" @click="reasonOpen = false">Annuller</button>
    </form>
  </div>

  <!-- Ark: bekræft, før nøglekoden vises. -->
  <div v-if="codeConfirm" class="scrim" @click.self="codeConfirm = false">
    <div class="sheet">
      <span class="handle" aria-hidden="true"></span>
      <h2>Vis nøglekoden til {{ stop?.name }}?</h2>
      <p class="muted">Koden vises i 20 sekunder. Chefen kan se, hvem der har set den og hvornår.</p>
      <button class="btn btn-primary btn-large" type="button" @click="showCode">Vis nøglekode</button>
      <button class="btn btn-text" type="button" @click="codeConfirm = false">Annuller</button>
    </div>
  </div>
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

.tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 40px;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--accent-container);
  color: var(--accent);
  font-weight: 600;
}

.tag.done {
  background: #e6f4ea;
  color: #1e6b34;
}

.code {
  padding: 20px;
  border-radius: var(--radius);
  background: #124b64;
  background: linear-gradient(135deg in oklch, #246582, #013346);
  color: #fff;
}

.code p {
  margin: 0;
}

.code-label {
  display: flex;
  align-items: center;
  gap: 6px;
  opacity: 0.85;
}

.code-value {
  font-size: 3rem;
  font-weight: 800;
  letter-spacing: 0.15em;
}

.code-where {
  margin: 4px 0 8px !important;
}

.code .muted {
  color: rgb(255 255 255 / 0.75);
  margin-bottom: 12px !important;
}

.code .btn {
  color: #fff;
  border-color: rgb(255 255 255 / 0.4);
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

.small {
  font-size: 0.85rem;
}

/* Knapperne står nederst, hvor tommelfingeren er. */
.bottom {
  position: sticky;
  bottom: 0;
  display: grid;
  gap: 12px;
  margin-top: auto;
  padding: 16px 0 calc(8px + env(safe-area-inset-bottom));
  background: linear-gradient(to top, var(--bg) 80%, transparent);
}

.done-btn {
  min-height: 64px;
  font-size: 1.2rem;
}

.two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.danger {
  color: var(--danger);
  border-color: var(--danger);
}

.danger:hover {
  background: var(--danger-container);
}

/* Fortryd står lige over knapperne, så den kan nås med tommelfingeren, men med afstand, så den ikke rammes ved et uheld. */
.toast {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 24px;
  padding: 12px 12px 12px 16px;
  border-radius: 12px;
  background: var(--ink);
  color: #fff;
  font-size: 0.9rem;
  animation: toast-in 0.2s ease-out;
}

.undo {
  min-height: 40px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  background: rgb(255 255 255 / 0.15);
  color: #fff;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

@keyframes toast-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}

/* Arkene glider op nedefra over en mørkeblå baggrund. */
.scrim {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgb(1 51 70 / 0.55);
}

.sheet {
  display: grid;
  gap: 12px;
  width: 100%;
  max-width: 520px;
  padding: 12px 20px calc(20px + env(safe-area-inset-bottom));
  border-radius: 20px 20px 0 0;
  background: var(--bg);
  animation: sheet-in 0.25s ease-out;
}

.sheet h2 {
  font-size: 1.25rem;
  margin: 8px 0 4px;
}

.handle {
  justify-self: center;
  width: 40px;
  height: 5px;
  border-radius: 3px;
  background: var(--outline);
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

@keyframes sheet-in {
  from {
    transform: translateY(100%);
  }
}
</style>
