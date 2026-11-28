<script setup>
// Organisme: papkortet som formular (C6/C7 i Figma).
// Felterne står i samme rækkefølge som på papkortet, så chefen kan taste et kort ind fra toppen og ned
// (heuristisk evaluering, fund 9). Kortet kan gemmes halvt udfyldt. Så står kunden under "Mangler oplysninger".
import { computed, onMounted, ref, watch } from 'vue';
import { KeyRound, X } from '@lucide/vue';
import { api } from '../../api.js';
import { MONTHS } from '../../lib/months.js';

const props = defineProps({
  customer: { type: Object, default: null }, // null = ny kunde
  readOnly: { type: Boolean, default: false }, // demobrugeren
});
const emit = defineEmits(['close', 'saved']);

const dialog = ref(null);
const isNew = computed(() => !props.customer);

// Formularen arbejder på en kopi, så listen ikke ændrer sig, før der er gemt.
function emptyForm() {
  return {
    name: '', address: '', price_outside: '', price_inside: '', postal_code: '', city: '', district: '',
    phone: '', email: '', roll: '', months: [], notes: '', key_code: '', key_location: '',
  };
}
const form = ref(emptyForm());

function fill(c) {
  form.value = c
    ? {
        ...emptyForm(),
        ...c,
        price_outside: c.price_outside ?? '',
        price_inside: c.price_inside ?? '',
        district: c.district ?? '',
        phone: c.phone ?? '',
        email: c.email ?? '',
        roll: c.roll ?? '',
        notes: c.notes ?? '',
        months: [...(c.months ?? [])],
      }
    : emptyForm();
}

onMounted(() => {
  fill(props.customer);
  dialog.value.showModal();
});

// ════════ Postby ud fra postnummeret ════════
const cityHint = ref('');
watch(
  () => form.value.postal_code,
  async (code) => {
    cityHint.value = '';
    // Kun når postnummeret ændres, ikke når en eksisterende kunde åbnes.
    if (!/^\d{4}$/.test(code) || props.readOnly || code === props.customer?.postal_code) return;
    try {
      const data = await api.get(`/postal-codes/${code}`);
      form.value.city = data.city;
    } catch (e) {
      cityHint.value = e.message;
    }
  },
);

function toggleMonth(month) {
  const months = form.value.months;
  form.value.months = months.includes(month) ? months.filter((m) => m !== month) : [...months, month].sort((a, b) => a - b);
}

// ════════ Gem ════════
const saving = ref(false);
const error = ref('');
const fieldErrors = ref({});

function toNumber(value) {
  return value === '' || value === null ? null : Number(value);
}

// Skift af rul er en permanent flytning, så den skal bekræftes ligesom i ⋯-menuen (fund 10).
const confirmRoll = ref(false);
const rollChanged = computed(() => !isNew.value && toNumber(form.value.roll) !== props.customer.roll);

async function save() {
  // Første tryk på "Gem" viser bekræftelsen. "Flyt permanent" er også en gem-knap og gemmer så.
  if (rollChanged.value && !confirmRoll.value) {
    confirmRoll.value = true;
    return;
  }
  confirmRoll.value = false;
  saving.value = true;
  error.value = '';
  fieldErrors.value = {};
  const f = form.value;
  const body = {
    name: f.name, address: f.address, postal_code: f.postal_code, city: f.city, district: f.district,
    phone: f.phone, email: f.email, roll: toNumber(f.roll), months: f.months, notes: f.notes,
    price_outside: toNumber(f.price_outside), price_inside: toNumber(f.price_inside),
  };
  try {
    if (isNew.value) {
      await api.post('/customers', { ...body, key_code: f.key_code, key_location: f.key_location });
    } else {
      await api.put(`/customers/${props.customer.id}`, body);
    }
    emit('saved');
  } catch (e) {
    error.value = e.message;
    for (const field of e.data?.fields ?? []) fieldErrors.value[field.field] = field.message ?? 'Tjek feltet.';
  } finally {
    saving.value = false;
  }
}

// ════════ Nøglekode (kun for en kunde, der findes) ════════
// Koden vises i 20 sekunder, og hver visning logges på serveren.
const code = ref(null);
const codeLeft = ref(0);
let codeTimer = null;
const editingCode = ref(false);
const newCode = ref({ key_code: '', key_location: '' });

async function showCode() {
  error.value = '';
  try {
    code.value = await api.get(`/customers/${props.customer.id}/key-code`);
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

async function saveCode() {
  error.value = '';
  try {
    await api.put(`/customers/${props.customer.id}/key-code`, newCode.value);
    editingCode.value = false;
    emit('saved', { keepOpen: true });
  } catch (e) {
    error.value = e.message;
  }
}

// ════════ Slet: kræver bekræftelse, fordi det ikke kan fortrydes ════════
const confirmDelete = ref(false);

async function remove() {
  try {
    await api.delete(`/customers/${props.customer.id}`);
    emit('saved');
  } catch (e) {
    error.value = e.message;
  }
}

function close() {
  hideCode();
  emit('close');
}
</script>

<template>
  <dialog ref="dialog" class="dialog" aria-labelledby="customer-title" @cancel.prevent="close">
    <form class="form" @submit.prevent="save">
      <header class="head">
        <h2 id="customer-title">{{ isNew ? 'Ny kunde' : form.name }}</h2>
        <button type="button" class="close" aria-label="Luk" @click="close"><X :size="20" aria-hidden="true" /></button>
      </header>

      <div class="scroll">
        <fieldset :disabled="readOnly">
          <legend class="visually-hidden">Papkortet</legend>
          <div class="grid">
            <div class="field wide">
              <label for="c-name">Navn</label>
              <input id="c-name" v-model="form.name" required maxlength="200" autocomplete="off" />
            </div>
            <div class="field wide">
              <label for="c-address">Adresse</label>
              <input id="c-address" v-model="form.address" required maxlength="200" autocomplete="off" />
            </div>
            <div class="field">
              <label for="c-out">Udvendig pris (kr.)</label>
              <input id="c-out" v-model="form.price_outside" type="number" min="0" inputmode="numeric" />
            </div>
            <div class="field">
              <label for="c-in">Indvendig pris (kr.)</label>
              <input id="c-in" v-model="form.price_inside" type="number" min="0" inputmode="numeric" />
            </div>
            <p class="hint wide">Lad et prisfelt stå tomt, hvis det ikke skal udføres – ligesom på papkortet.</p>
            <div class="field">
              <label for="c-postal">Postnummer</label>
              <input id="c-postal" v-model="form.postal_code" required inputmode="numeric" maxlength="4" pattern="\d{4}" />
            </div>
            <div class="field">
              <label for="c-city">Postby <span class="muted">(udfyldes automatisk)</span></label>
              <input id="c-city" v-model="form.city" required maxlength="100" />
              <span v-if="cityHint" class="hint">{{ cityHint }}</span>
            </div>
            <div class="field wide">
              <label for="c-district">Bystednavn <span class="muted">(fx Flauenskjold, hvis det ikke er postbyen)</span></label>
              <input id="c-district" v-model="form.district" maxlength="100" />
            </div>
            <div class="field">
              <label for="c-phone">Telefon</label>
              <input id="c-phone" v-model="form.phone" type="tel" maxlength="30" />
            </div>
            <div class="field">
              <label for="c-email">E-mail</label>
              <input id="c-email" v-model="form.email" type="email" maxlength="200" />
              <span v-if="fieldErrors.email" class="error">{{ fieldErrors.email }}</span>
            </div>
            <div class="field">
              <label for="c-roll">Rul</label>
              <select id="c-roll" v-model="form.roll">
                <option value="">Ikke valgt</option>
                <option v-for="r in [1, 6, 15, 24]" :key="r" :value="r">Rul {{ r }}.</option>
              </select>
            </div>
          </div>

          <div class="months" role="group" aria-label="Måneder">
            <span class="label">Måneder</span>
            <button
              v-for="(m, i) in MONTHS"
              :key="m"
              type="button"
              class="month"
              :aria-pressed="form.months.includes(i + 1)"
              @click="toggleMonth(i + 1)"
            >
              {{ m.slice(0, 3) }}
            </button>
          </div>

          <div class="field">
            <label for="c-notes">Note til medarbejderen</label>
            <textarea id="c-notes" v-model="form.notes" rows="2" maxlength="2000"></textarea>
          </div>

          <!-- Ny kunde: nøglekoden kan skrives med det samme. -->
          <div v-if="isNew" class="grid keybox">
            <div class="field">
              <label for="c-key">Nøglekode</label>
              <input id="c-key" v-model="form.key_code" maxlength="100" autocomplete="off" />
            </div>
            <div class="field">
              <label for="c-keyloc">Nøglen ligger</label>
              <input id="c-keyloc" v-model="form.key_location" maxlength="200" autocomplete="off" />
            </div>
            <p class="hint wide">Gemmes krypteret. Hver visning bliver logget.</p>
          </div>
        </fieldset>

        <!-- Kunde, der findes: koden vises for sig og logges. -->
        <section v-if="!isNew" class="keybox">
          <p class="label"><KeyRound :size="16" aria-hidden="true" /> Nøglekode</p>
          <template v-if="code">
            <p class="code">{{ code.keyCode || '–' }}</p>
            <p v-if="code.keyLocation">Nøglen ligger: {{ code.keyLocation }}</p>
            <p class="hint">Skjules om {{ codeLeft }} sek. · Visningen er logget.</p>
            <button type="button" class="btn" @click="hideCode">Skjul</button>
          </template>
          <template v-else-if="editingCode">
            <div class="grid">
              <div class="field">
                <label for="n-key">Ny nøglekode</label>
                <input id="n-key" v-model="newCode.key_code" maxlength="100" autocomplete="off" />
              </div>
              <div class="field">
                <label for="n-keyloc">Nøglen ligger</label>
                <input id="n-keyloc" v-model="newCode.key_location" maxlength="200" autocomplete="off" />
              </div>
            </div>
            <p class="hint">Tomme felter fjerner koden.</p>
            <div class="row">
              <button type="button" class="btn btn-primary" @click="saveCode">Gem nøglekode</button>
              <button type="button" class="btn btn-text" @click="editingCode = false">Annuller</button>
            </div>
          </template>
          <template v-else>
            <!-- Fast antal prikker, så kodens længde ikke afsløres. -->
            <p v-if="customer.has_key_code" class="dots" aria-label="Skjult">••••••</p>
            <p v-else class="muted">Ingen nøglekode.</p>
            <div v-if="!readOnly" class="row">
              <button v-if="customer.has_key_code" type="button" class="btn" @click="showCode">Vis i 20 sek.</button>
              <button type="button" class="btn btn-text" @click="editingCode = true; newCode = { key_code: '', key_location: '' }">
                {{ customer.has_key_code ? 'Skift' : 'Tilføj nøglekode' }}
              </button>
            </div>
            <p class="hint">Gemt krypteret. Hver visning bliver logget.</p>
          </template>
        </section>
      </div>

      <p v-if="error" class="error msg" role="alert">{{ error }}</p>

      <div v-if="confirmRoll" class="confirm" role="alertdialog" aria-labelledby="confirm-title">
        <p id="confirm-title"><strong>Flyt {{ form.name }} til {{ form.roll ? `rul ${form.roll}.` : 'intet rul' }} permanent?</strong></p>
        <p>Kunden tages af sin arbejdsseddel og skal placeres på en seddel i det nye rul.</p>
        <div class="row">
          <button type="button" class="btn btn-text" @click="confirmRoll = false">Annuller</button>
          <button type="submit" class="btn btn-primary">Flyt permanent</button>
        </div>
      </div>

      <footer v-if="!readOnly" class="foot">
        <template v-if="confirmDelete">
          <span class="warn">Slet {{ form.name }}? Det kan ikke fortrydes.</span>
          <button type="button" class="btn btn-text" @click="confirmDelete = false">Annuller</button>
          <button type="button" class="btn danger-filled" @click="remove">Slet kunde</button>
        </template>
        <template v-else>
          <button v-if="!isNew" type="button" class="btn btn-text danger" @click="confirmDelete = true">Slet kunde</button>
          <span class="spacer"></span>
          <button type="button" class="btn" @click="close">Annuller</button>
          <button type="submit" class="btn btn-primary" :disabled="saving">{{ saving ? 'Gemmer …' : isNew ? 'Opret kunde' : 'Gem ændringer' }}</button>
        </template>
      </footer>
      <footer v-else class="foot"><span class="muted">Demobrugeren kan kun se.</span></footer>
    </form>
  </dialog>
</template>

<style scoped>
.dialog {
  width: min(720px, calc(100vw - 32px));
  max-height: calc(100dvh - 48px);
  padding: 0;
  border: 0;
  border-radius: 20px;
  box-shadow: 0 20px 60px rgb(1 51 70 / 0.3);
}

.dialog::backdrop {
  background: rgb(1 51 70 / 0.55);
}

.form {
  display: grid;
  grid-template-rows: auto 1fr auto auto;
  max-height: calc(100dvh - 48px);
}

.head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px;
  background: #124b64;
  background: linear-gradient(135deg in oklch, #246582, #013346);
  color: #fff;
}

.head h2 {
  font-size: 1.375rem;
}

.close {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 50%;
  background: rgb(255 255 255 / 0.15);
  color: #fff;
  cursor: pointer;
}

/* Indholdet kan scrolles, og knapperne står fast nederst (fund 58). */
.scroll {
  overflow-y: auto;
  padding: 24px;
  display: grid;
  gap: 20px;
}

fieldset {
  display: grid;
  gap: 20px;
  margin: 0;
  padding: 0;
  border: 0;
  min-width: 0;
}

.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: start;
  gap: 16px;
}

.wide {
  grid-column: 1 / -1;
}

.field input,
.field select,
.field textarea {
  min-height: 48px;
  padding: 10px 14px;
}

.hint {
  margin: -8px 0 0;
  font-size: 0.8rem;
  color: var(--ink-2);
}

.label {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--ink-2);
}

/* Månederne står 6 + 6 (fund 40). */
.months {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 8px;
}

.months .label {
  grid-column: 1 / -1;
}

.month {
  min-height: 40px;
  border: 1px solid var(--outline);
  border-radius: 8px;
  background: transparent;
  font: inherit;
  font-size: 0.875rem;
  text-transform: capitalize;
  cursor: pointer;
}

.month[aria-pressed='true'] {
  border-color: var(--accent);
  background: var(--accent);
  color: #fff;
  font-weight: 600;
}

.keybox {
  display: grid;
  gap: 10px;
  padding: 16px;
  border-radius: 14px;
  background: var(--accent-container);
}

.keybox p {
  margin: 0;
}

.keybox > .btn {
  justify-self: start;
}

.dots,
.code {
  font-size: 1.75rem;
  font-weight: 800;
  letter-spacing: 0.2em;
}

.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.confirm {
  margin: 0 24px 12px;
  padding: 16px;
  border-radius: 12px;
  background: #fdf0e6;
}

.confirm p {
  margin: 0 0 8px;
}

.msg {
  padding: 0 24px 12px;
}

.foot {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 16px 24px;
  border-top: 1px solid var(--line);
}

.spacer {
  flex: 1;
}

.warn {
  flex: 1;
  font-weight: 600;
  color: var(--danger);
}

.danger {
  color: var(--danger);
}

.danger-filled {
  background: var(--danger);
  border-color: var(--danger);
  color: #fff;
}

@media (max-width: 600px) {
  .grid {
    grid-template-columns: 1fr;
  }

  .months {
    grid-template-columns: repeat(4, 1fr);
  }
}
</style>
