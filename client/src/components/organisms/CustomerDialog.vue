<script setup>
// Organisme: papkortet i en dialog. En kunde, der findes, åbner til at læse (C6 i Figma, CustomerFacts).
// "Rediger" skifter til formularen (C7). En ny kunde åbner direkte i formularen.
// Felterne står i samme rækkefølge som på papkortet, så chefen kan taste et kort ind fra toppen og ned
// (heuristisk evaluering, fund 9). Kortet kan gemmes halvt udfyldt. Så står kunden under "Mangler oplysninger".
import { computed, onMounted, ref, watch } from 'vue';
import { PhKey, PhX } from '@phosphor-icons/vue';
import { api } from '../../api.js';
import { ROLLS, START_DAYS, rollName } from '../../lib/rolls.js';
import AppChip from '../atoms/AppChip.vue';
import KeyCodeReveal from '../molecules/KeyCodeReveal.vue';
import CustomerFacts from './CustomerFacts.vue';
import MonthPicker from '../molecules/MonthPicker.vue';

const props = defineProps({
  customer: { type: Object, default: null }, // null = ny kunde
  readOnly: { type: Boolean, default: false }, // demobrugeren
});
const emit = defineEmits(['close', 'saved']);

const dialog = ref(null);
const isNew = computed(() => !props.customer);
// Læs eller rediger. Demobrugeren kan kun læse.
const editing = ref(!props.customer);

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

// Linjen under navnet: "Skolevej 4, 9330 Dronninglund · 4. rul · Flauenskjold" (C7 i Figma).
const subtitle = computed(() => {
  const c = props.customer;
  if (!c) return 'Tast papkortet ind fra toppen og ned. Kortet kan gemmes halvt udfyldt.';
  const parts = [`${c.address}, ${c.postal_code} ${c.city}`];
  if (c.roll) parts.push(rollName(c.roll));
  if (c.district) parts.push(c.district);
  return parts.join(' · ');
});

// Rul vælges med chips. Tryk på det valgte rul igen for at fjerne det.
function pickRoll(r) {
  form.value.roll = form.value.roll === r ? '' : r;
}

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
// Koden vises i 20 sekunder (KeyCodeReveal), og hver visning logges på serveren.
const code = ref(null);
const editingCode = ref(false);
const newCode = ref({ key_code: '', key_location: '' });

async function showCode() {
  error.value = '';
  try {
    code.value = await api.get(`/customers/${props.customer.id}/key-code`);
  } catch (e) {
    error.value = e.message;
  }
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

function startEditing() {
  code.value = null;
  editing.value = true;
}

// Annuller i formularen: en ny kunde lukker dialogen. En kunde, der findes, går tilbage til at læse,
// og det, der er tastet, glemmes.
function cancel() {
  if (isNew.value) return close();
  fill(props.customer);
  confirmRoll.value = false;
  confirmDelete.value = false;
  editingCode.value = false;
  error.value = '';
  fieldErrors.value = {};
  editing.value = false;
}

function close() {
  code.value = null;
  emit('close');
}
</script>

<template>
  <dialog ref="dialog" class="dialog" aria-labelledby="customer-title" @cancel.prevent="close">
    <form class="form" @submit.prevent="save">
      <header class="head">
        <div>
          <h2 id="customer-title">{{ isNew ? 'Ny kunde' : customer.name }}</h2>
          <p class="muted sub">{{ subtitle }}</p>
        </div>
        <div class="head-tools">
          <button v-if="!editing && !readOnly" type="button" class="btn edit" @click="startEditing">Rediger</button>
          <button type="button" class="close" aria-label="Luk" @click="close"><PhX :size="22" aria-hidden="true" /></button>
        </div>
      </header>

      <div v-if="!editing" class="scroll">
        <CustomerFacts :customer="customer" :code="code" :can-show-code="!readOnly" @show-code="showCode" @hide-code="code = null" />
      </div>

      <div v-else class="scroll">
        <fieldset :disabled="readOnly">
          <legend class="visually-hidden">Papkortet</legend>
          <!-- Felterne har teksten oppe i kanten (Material "outlined"), som i C7 i Figma. -->
          <div class="grid">
            <div class="field">
              <label for="c-name">Navn</label>
              <input id="c-name" v-model="form.name" required maxlength="200" autocomplete="off" />
            </div>
            <div class="field">
              <label for="c-phone">Telefon</label>
              <input id="c-phone" v-model="form.phone" type="tel" maxlength="30" />
            </div>
            <div class="field">
              <label for="c-address">Adresse</label>
              <input id="c-address" v-model="form.address" required maxlength="200" autocomplete="off" />
            </div>
            <div class="field">
              <label for="c-district">Bystednavn</label>
              <input id="c-district" v-model="form.district" maxlength="100" placeholder="Fx Flauenskjold, hvis det ikke er postbyen" />
            </div>
            <div class="field">
              <label for="c-out">Udvendig pris</label>
              <input id="c-out" v-model="form.price_outside" type="number" min="0" inputmode="numeric" placeholder="kr." />
            </div>
            <div class="field">
              <label for="c-in">Indvendig pris</label>
              <input id="c-in" v-model="form.price_inside" type="number" min="0" inputmode="numeric" placeholder="kr." />
            </div>
            <p class="hint wide">Mindst ét prisfelt skal udfyldes. Lad et felt stå tomt, hvis det ikke skal udføres – ligesom på papkortet.</p>
            <div class="field">
              <label for="c-postal">Postnummer</label>
              <input id="c-postal" v-model="form.postal_code" required inputmode="numeric" maxlength="4" pattern="\d{4}" />
            </div>
            <div class="field">
              <label for="c-city">Postby (udfyldes automatisk)</label>
              <input id="c-city" v-model="form.city" class="auto" required maxlength="100" />
              <span v-if="cityHint" class="hint">{{ cityHint }}</span>
            </div>
            <div class="field wide">
              <label for="c-notes">Note</label>
              <textarea id="c-notes" v-model="form.notes" rows="1" maxlength="2000" placeholder="Til medarbejderen, fx hvor der skal ringes på"></textarea>
            </div>
            <div class="field">
              <label for="c-email">E-mail</label>
              <input id="c-email" v-model="form.email" type="email" maxlength="200" />
              <span v-if="fieldErrors.email" class="error">{{ fieldErrors.email }}</span>
            </div>
          </div>

          <div class="rolls" role="group" aria-labelledby="roll-label">
            <span id="roll-label" class="group-label">Rul</span>
            <div class="chips">
              <!-- Startdagen står med, fordi det er den, chefen har skrevet på papkortet (fx 24 = 4. rul). -->
              <AppChip v-for="r in ROLLS" :key="r" :selected="form.roll === r" @click="pickRoll(r)">
                {{ rollName(r) }} <span class="start-day">· {{ START_DAYS[r] }}.</span>
              </AppChip>
            </div>
          </div>

          <MonthPicker v-model="form.months" :disabled="readOnly" />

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
          <p v-if="!code" class="label"><PhKey weight="duotone" :size="16" aria-hidden="true" /> Nøglekode</p>
          <KeyCodeReveal v-if="code" :key-code="code.keyCode" :key-location="code.keyLocation" @hide="code = null" />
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
        <p id="confirm-title"><strong>Flyt {{ form.name }} til {{ form.roll ? rollName(form.roll) : 'intet rul' }} permanent?</strong></p>
        <p>Kunden tages af sin arbejdsseddel og skal placeres på en seddel i det nye rul.</p>
        <div class="row">
          <button type="button" class="btn btn-text" @click="confirmRoll = false">Annuller</button>
          <button type="submit" class="btn btn-primary">Flyt permanent</button>
        </div>
      </div>

      <footer v-if="readOnly" class="foot"><span class="muted">Demobrugeren kan kun se.</span></footer>
      <footer v-else-if="editing" class="foot">
        <template v-if="confirmDelete">
          <span class="warn">Slet {{ form.name }}? Det kan ikke fortrydes.</span>
          <button type="button" class="btn btn-text" @click="confirmDelete = false">Annuller</button>
          <button type="button" class="btn danger-filled" @click="remove">Slet kunde</button>
        </template>
        <template v-else>
          <button type="submit" class="btn btn-primary btn-large" :disabled="saving">{{ saving ? 'Gemmer …' : isNew ? 'Opret kunde' : 'Gem ændringer' }}</button>
          <button type="button" class="btn btn-text" @click="cancel">Annuller</button>
          <span class="spacer"></span>
          <button v-if="!isNew" type="button" class="btn btn-text danger" @click="confirmDelete = true">Slet kunde</button>
        </template>
      </footer>
    </form>
  </dialog>
</template>

<style scoped>
.dialog {
  width: min(760px, calc(100vw - 32px));
  max-height: calc(100dvh - 48px);
  padding: 0;
  border: 0;
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-dialog);
}

.dialog::backdrop {
  background: var(--scrim);
}

.form {
  display: grid;
  grid-template-rows: auto 1fr auto auto;
  max-height: calc(100dvh - 48px);
}

.head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--space-4);
  padding: var(--space-8) var(--space-8) var(--space-2);
}

.head h2 {
  font-size: 2rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.sub {
  margin: 6px 0 0;
}

.head-tools {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

/* Lille knap med kant som i C6. */
.edit {
  min-height: 40px;
  padding: 0 var(--space-4);
  border-width: 1.5px;
  border-color: var(--accent);
  font-size: var(--text-md);
}

.close {
  display: grid;
  place-items: center;
  flex: none;
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--ink-2);
  cursor: pointer;
}

.close:hover {
  background: var(--soft);
}

/* Indholdet kan scrolles, og knapperne står fast nederst (fund 58). */
.scroll {
  overflow-y: auto;
  padding: var(--space-6) var(--space-8);
  display: grid;
  gap: var(--space-5);
}

fieldset {
  display: grid;
  gap: var(--space-5);
  margin: 0;
  padding: 0;
  border: 0;
  min-width: 0;
}

.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: start;
  gap: var(--space-5) var(--space-3);
}

.wide {
  grid-column: 1 / -1;
}

/* Teksten ligger i feltets kant, som i Material og mockuppen. */
.field {
  position: relative;
}

.field > label {
  position: absolute;
  top: -9px;
  left: 12px;
  z-index: 1;
  padding: 0 var(--space-1);
  background: var(--surface);
  font-size: var(--text-xs);
  font-weight: 500;
}

.field input,
.field select,
.field textarea {
  min-height: 56px;
  padding: var(--space-4);
  border-radius: var(--radius-sm);
}

.field textarea {
  resize: vertical;
}

/* Postbyen udfyldes af appen. Den grå baggrund viser det, men feltet kan stadig rettes. */
.field .auto {
  background: var(--soft);
}

.group-label {
  display: block;
  margin-bottom: var(--space-3);
  font-size: var(--text-md);
  font-weight: 500;
  color: var(--ink-2);
}

.start-day {
  opacity: 0.7;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.hint {
  margin: -6px 0 0;
  font-size: var(--text-sm);
  color: var(--ink-2);
}

.label {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: var(--text-md);
  font-weight: 600;
  color: var(--ink-2);
}

.keybox {
  display: grid;
  gap: 10px;
  padding: var(--space-4);
  border-radius: 14px;
  background: var(--accent-container);
}

.keybox p {
  margin: 0;
}

.keybox > .btn {
  justify-self: start;
}

/* Fast antal prikker, så kodens længde ikke afsløres. */
.dots {
  font-size: var(--text-2xl);
  font-weight: 800;
  letter-spacing: 0.2em;
}

.row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.confirm {
  margin: 0 var(--space-8) var(--space-3);
  padding: var(--space-4);
  border-radius: var(--radius-md);
  background: var(--warn-container);
}

.confirm p {
  margin: 0 0 var(--space-2);
}

.msg {
  padding: 0 var(--space-8) var(--space-3);
}

.foot {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0 var(--space-8);
  padding: var(--space-5) 0 28px;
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
  color: var(--on-accent);
}

@media (max-width: 600px) {
  .grid {
    grid-template-columns: 1fr;
  }
}
</style>
