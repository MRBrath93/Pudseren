<script setup>
// Organisme: papkortet i en dialog. En kunde, der findes, åbner til at læse (C6 i Figma, CustomerFacts).
// "Rediger" skifter til formularen (C7). En ny kunde åbner direkte i formularen.
// Felterne står i samme rækkefølge som på papkortet, så chefen kan taste et kort ind fra toppen og ned
// (heuristisk evaluering, fund 9). Kortet kan gemmes halvt udfyldt. Så står kunden under "Mangler oplysninger".
import { computed, onMounted, ref, watch } from 'vue';
import { PhKey, PhX } from '@phosphor-icons/vue';
import { api } from '../../api.js';
import { phoneText } from '../../lib/customers.js';
import { ROLLS, START_DAYS, rollName } from '../../lib/rolls.js';
import AppButton from '../atoms/AppButton.vue';
import AppChip from '../atoms/AppChip.vue';
import KeyCodeReveal from '../molecules/KeyCodeReveal.vue';
import TextField from '../molecules/TextField.vue';
import CustomerFacts from './CustomerFacts.vue';
import MonthPicker from '../molecules/MonthPicker.vue';

const props = defineProps({
  customer: { type: Object, default: null }, // null = ny kunde
});
// close: dialogen lukkes. saved: kunden er gemt, så listen skal hentes igen.
const emit = defineEmits(['close', 'saved']);

const dialog = ref(null); // selve dialog-elementet, så det kan åbnes
const isNew = computed(() => !props.customer);
// true: formularen vises. false: kortet vises til at læse.
const editing = ref(!props.customer);

// Formularen arbejder på en kopi af kunden, så listen ikke ændrer sig, før der er gemt.
// emptyForm er alle felter tomme, som på et nyt papkort.
function emptyForm() {
  return {
    name: '', address: '', price_outside: '', price_inside: '', postal_code: '', city: '', district: '',
    phone: '', email: '', roll: '', months: [], notes: '', key_code: '', key_location: '',
  };
}
const form = ref(emptyForm());

// Fylder formularen med kundens oplysninger, eller med tomme felter til en ny kunde.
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

// Når dialogen åbnes: fyld felterne og vis den oven på siden.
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
// Når chefen har skrevet fire cifre, slår appen postbyen op og skriver den i feltet.
const cityHint = ref(''); // besked, hvis postnummeret ikke findes
watch(
  () => form.value.postal_code,
  async (code) => {
    cityHint.value = '';
    // Kun når postnummeret ændres, ikke når en eksisterende kunde åbnes.
    if (!/^\d{4}$/.test(code) || code === props.customer?.postal_code) return;
    try {
      const data = await api.get(`/postal-codes/${code}`);
      form.value.city = data.city;
    } catch (e) {
      cityHint.value = e.message;
    }
  },
);

// ════════ Gem ════════
const saving = ref(false); // true, mens kunden gemmes
const error = ref('');
const fieldErrors = ref({}); // fejl ved de enkelte felter, fx { postal_code: 'Postnummer skal være 4 cifre.' }

// Et tomt prisfelt gemmes som "ingen pris" og ikke som 0 kr., fordi tomt betyder, at arbejdet ikke udføres.
function toNumber(value) {
  return value === '' || value === null ? null : Number(value);
}

// Skift af rul er en permanent flytning, så den skal bekræftes ligesom i ⋯-menuen (fund 10).
const confirmRoll = ref(false);
// true, når chefen har valgt et andet rul end det, kunden har nu.
const rollChanged = computed(() => !isNew.value && toNumber(form.value.roll) !== props.customer.roll);

// Gemmer kunden. En ny kunde gemmes sammen med nøglekoden. Hos en kunde, der findes, gemmes nøglekoden for sig.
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
  // Det, der sendes til serveren. Telefonnummeret skrives pænt, og tomme priser bliver til "ingen pris".
  const f = form.value;
  const body = {
    name: f.name, address: f.address, postal_code: f.postal_code, city: f.city, district: f.district,
    phone: phoneText(f.phone), email: f.email, roll: toNumber(f.roll), months: f.months, notes: f.notes,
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
    // Serveren fortæller, hvilke felter der er forkerte. Fejlen vises ved feltet.
    for (const field of e.data?.fields ?? []) fieldErrors.value[field.field] = field.message ?? 'Tjek feltet.';
  } finally {
    saving.value = false;
  }
}

// ════════ Nøglekode (kun for en kunde, der findes) ════════
// Koden vises i 20 sekunder (KeyCodeReveal), og hver visning logges på serveren.
const code = ref(null); // den viste nøglekode, eller null
const editingCode = ref(false); // true, mens chefen skriver en ny nøglekode
const newCode = ref({ key_code: '', key_location: '' });

// Henter nøglekoden for sig. Serveren logger hver visning.
async function showCode() {
  error.value = '';
  try {
    code.value = await api.get(`/customers/${props.customer.id}/key-code`);
  } catch (e) {
    error.value = e.message;
  }
}

// Gemmer en ny nøglekode. Tomme felter fjerner koden.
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
const confirmDelete = ref(false); // true, mens "Slet kunde?" vises

// Sletter kunden efter bekræftelsen i bunden af dialogen.
async function remove() {
  try {
    await api.delete(`/customers/${props.customer.id}`);
    emit('saved');
  } catch (e) {
    error.value = e.message;
  }
}

// Skifter fra at læse kortet til at rette det. Vises nøglekoden, skjules den.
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

// Lukker dialogen og skjuler nøglekoden, hvis den vises.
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
          <AppButton v-if="!editing" variant="outlined" class="edit" @click="startEditing">Rediger</AppButton>
          <button type="button" class="close" aria-label="Luk" @click="close"><PhX :size="22" aria-hidden="true" /></button>
        </div>
      </header>

      <div v-if="!editing" class="scroll">
        <CustomerFacts :customer="customer" :code="code" @show-code="showCode" @hide-code="code = null" />
      </div>

      <div v-else class="scroll">
        <fieldset>
          <legend class="visually-hidden">Papkortet</legend>
          <!-- Felterne har teksten oppe i kanten (Material "outlined"), som i C7 i Figma. -->
          <div class="grid">
            <TextField id="c-name" v-model="form.name" label="Navn" required maxlength="200" :error="fieldErrors.name" />
            <TextField id="c-phone" v-model="form.phone" label="Telefon" type="tel" maxlength="30" :error="fieldErrors.phone" />
            <TextField id="c-address" v-model="form.address" label="Adresse" required maxlength="200" :error="fieldErrors.address" />
            <TextField
              id="c-district"
              v-model="form.district"
              label="Bystednavn"
              maxlength="100"
              placeholder="Fx Flauenskjold, hvis det ikke er postbyen"
              :error="fieldErrors.district"
            />
            <TextField
              id="c-out"
              v-model="form.price_outside"
              label="Udvendig pris"
              type="number"
              min="0"
              inputmode="numeric"
              placeholder="kr."
              :error="fieldErrors.price_outside"
            />
            <TextField
              id="c-in"
              v-model="form.price_inside"
              label="Indvendig pris"
              type="number"
              min="0"
              inputmode="numeric"
              placeholder="kr."
              :error="fieldErrors.price_inside"
            />
            <p class="hint wide">Mindst ét prisfelt skal udfyldes. Lad et felt stå tomt, hvis det ikke skal udføres – ligesom på papkortet.</p>
            <TextField
              id="c-postal"
              v-model="form.postal_code"
              label="Postnummer"
              required
              inputmode="numeric"
              maxlength="4"
              pattern="\d{4}"
              :error="fieldErrors.postal_code"
            />
            <TextField
              id="c-city"
              v-model="form.city"
              label="Postby (udfyldes automatisk)"
              required
              maxlength="100"
              muted
              :hint="cityHint"
              :error="fieldErrors.city"
            />
            <TextField
              id="c-notes"
              v-model="form.notes"
              label="Note"
              maxlength="2000"
              placeholder="Til medarbejderen, fx hvor der skal ringes på"
              multiline
              class="wide"
              :error="fieldErrors.notes"
            />
            <TextField id="c-email" v-model="form.email" label="E-mail" type="email" maxlength="200" :error="fieldErrors.email" />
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

          <MonthPicker v-model="form.months" />

          <!-- Ny kunde: nøglekoden kan skrives med det samme. -->
          <div v-if="isNew" class="grid keybox">
            <TextField id="c-key" v-model="form.key_code" label="Nøglekode" maxlength="100" />
            <TextField id="c-keyloc" v-model="form.key_location" label="Nøglen ligger" maxlength="200" />
            <p class="hint wide">Gemmes krypteret. Hver visning bliver logget.</p>
          </div>
        </fieldset>

        <!-- Kunde, der findes: koden vises for sig og logges. -->
        <section v-if="!isNew" class="keybox">
          <p v-if="!code" class="label"><PhKey weight="duotone" :size="16" aria-hidden="true" /> Nøglekode</p>
          <KeyCodeReveal v-if="code" :key-code="code.keyCode" :key-location="code.keyLocation" @hide="code = null" />
          <template v-else-if="editingCode">
            <div class="grid">
              <TextField id="n-key" v-model="newCode.key_code" label="Ny nøglekode" maxlength="100" />
              <TextField id="n-keyloc" v-model="newCode.key_location" label="Nøglen ligger" maxlength="200" />
            </div>
            <p class="hint">Tomme felter fjerner koden.</p>
            <div class="row">
              <AppButton @click="saveCode">Gem nøglekode</AppButton>
              <AppButton variant="text" @click="editingCode = false">Annuller</AppButton>
            </div>
          </template>
          <template v-else>
            <!-- Fast antal prikker, så kodens længde ikke afsløres. -->
            <p v-if="customer.has_key_code" class="dots" aria-label="Skjult">••••••</p>
            <p v-else class="muted">Ingen nøglekode.</p>
            <div class="row">
              <AppButton v-if="customer.has_key_code" variant="outlined" @click="showCode">Vis i 20 sek.</AppButton>
              <AppButton variant="text" @click="editingCode = true; newCode = { key_code: '', key_location: '' }">
                {{ customer.has_key_code ? 'Skift' : 'Tilføj nøglekode' }}
              </AppButton>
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
          <AppButton variant="text" @click="confirmRoll = false">Annuller</AppButton>
          <AppButton type="submit">Flyt permanent</AppButton>
        </div>
      </div>

      <footer v-if="editing" class="foot">
        <template v-if="confirmDelete">
          <span class="warn">Slet {{ form.name }}? Det kan ikke fortrydes.</span>
          <AppButton variant="text" @click="confirmDelete = false">Annuller</AppButton>
          <AppButton variant="outlined" class="danger-filled" @click="remove">Slet kunde</AppButton>
        </template>
        <template v-else>
          <AppButton size="large" type="submit" :disabled="saving">{{ saving ? 'Gemmer …' : isNew ? 'Opret kunde' : 'Gem ændringer' }}</AppButton>
          <AppButton variant="text" @click="cancel">Annuller</AppButton>
          <span class="spacer"></span>
          <AppButton v-if="!isNew" variant="text" class="danger" @click="confirmDelete = true">Slet kunde</AppButton>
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
