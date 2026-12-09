<script setup>
// Side: Én by i et rul (C4 i Figma). Her laves arbejdssedlerne.
// Venstre: kunderne uden seddel, som chefen markerer.
// Højre: byens sedler (WorkSheetCard) og den nye seddel, mens den bliver lavet (SheetDraft).
// Siden henter data og sætter molekyler og organismer sammen. Udseendet ligger i komponenterne.
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ChevronRight } from '@lucide/vue';
import { api } from '../api.js';
import { count, lastDayIso, monthName, periodFrom, periodQuery } from '../lib/months.js';
import { ROLLS, rollName } from '../lib/rolls.js';
import AppButton from '../components/atoms/AppButton.vue';
import BreadCrumbs from '../components/molecules/BreadCrumbs.vue';
import ConfirmDialog from '../components/molecules/ConfirmDialog.vue';
import CustomerRow from '../components/molecules/CustomerRow.vue';
import MoreMenu from '../components/molecules/MoreMenu.vue';
import SelectField from '../components/molecules/SelectField.vue';
import UndoToast from '../components/molecules/UndoToast.vue';
import CustomerDialog from '../components/organisms/CustomerDialog.vue';
import SheetDraft from '../components/organisms/SheetDraft.vue';
import WorkSheetCard from '../components/organisms/WorkSheetCard.vue';

const route = useRoute();
const router = useRouter();

// Måned, rul og by læses fra adressen, fx /rul/4/Flauenskjold?year=2026&month=11.
const period = computed(() => periodFrom(route.query));
const roll = computed(() => Number(route.params.roll));
const town = computed(() => route.params.town);
const month = computed(() => monthName(period.value.month));

const data = ref(null); // byen fra serveren: kunder uden seddel, sedlerne og dem, der er sprunget over
const workers = ref([]); // medarbejderne, chefen kan vælge på en seddel
const error = ref('');
const busy = ref(false); // true, mens en ændring gemmes
const selected = ref(new Set()); // de kunder, chefen har markeret

// Henter byen i rullet (kunder med og uden seddel og sedlerne) og medarbejderne til tildelingen.
async function load() {
  error.value = '';
  try {
    const [townData, workerData] = await Promise.all([
      api.get(`/rolls/${roll.value}/towns/${encodeURIComponent(town.value)}?${periodQuery(period.value)}`),
      api.get('/rolls/workers'),
    ]);
    data.value = townData;
    workers.value = workerData.workers;
    selected.value = new Set();
  } catch (e) {
    error.value = e.message;
  }
}
// Hent byen, når siden åbnes, og igen, hvis rul, by eller måned skifter.
watch([roll, town, period], load, { immediate: true });

// Kører en ændring, viser fejlen, hvis den fejler, og henter siden igen.
async function change(work) {
  busy.value = true;
  error.value = '';
  try {
    await work();
    await load();
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}

// ════════ Markér kunder og saml dem på en seddel ════════
// Markér eller fjern markeringen af én kunde.
function toggle(id) {
  const next = new Set(selected.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  selected.value = next;
}

// De markerede kunder i den rækkefølge, de blev markeret. Den nye seddel starter i den rækkefølge.
// "Vælg alle" markerer alle kunder uden seddel på én gang (brugertest, chefen).
const allSelected = computed(() => data.value?.unplaced.length > 0 && selected.value.size === data.value.unplaced.length);
// Markerer alle kunder uden seddel, eller fjerner markeringen, hvis alle allerede er valgt.
function toggleAll() {
  const next = new Set();
  if (!allSelected.value) {
    for (const c of data.value.unplaced) next.add(c.id);
  }
  selected.value = next;
}

// De markerede kunder som hele kunder, ikke kun id'er, så den nye seddel kan vise navnene.
const selectedCustomers = computed(() => {
  const result = [];
  for (const id of selected.value) {
    const c = data.value?.unplaced.find((u) => u.id === id);
    if (c) result.push(c);
  }
  return result;
});
// Kun id'erne på de markerede kunder. Det er dem, serveren skal have.
const selectedIds = computed(() => {
  const ids = [];
  for (const c of selectedCustomers.value) ids.push(c.id);
  return ids;
});
// Hvor mange kunder i byen der allerede står på en seddel.
const placedCount = computed(() => {
  let sum = 0;
  for (const s of data.value?.sheets ?? []) sum += s.customer_list.length;
  return sum;
});
// Den nye seddel får næste nummer i byen, fx Flauenskjold 2. Serveren giver det samme nummer.
const nextSheetName = computed(() => {
  let highest = 0;
  for (const s of data.value.sheets) highest = Math.max(highest, s.number);
  return `${town.value} ${highest + 1}`;
});

// Ny seddel: først sedlen med kunderne, så dag og medarbejder, hvis chefen har valgt dem.
const createSheet = ({ customer_ids, worker_id, work_date }) =>
  change(async () => {
    const { sheet_id } = await api.post(`/rolls/${roll.value}/sheets`, { town: town.value, customer_ids });
    if (worker_id || work_date) {
      await api.put(`/rolls/${roll.value}/sheets/${sheet_id}/assignment?${periodQuery(period.value)}`, { worker_id, work_date });
    }
  });
// Det, chefen kan gøre med sedlerne. Bagefter hentes byen igen, og går noget galt, vises fejlen.
const addToSheet = (sheetId, ids = selectedIds.value) =>
  change(() => api.post(`/rolls/sheets/${sheetId}/customers`, { customer_ids: ids }));
const removeFromSheet = (sheetId, customerId) =>
  change(() => api.delete(`/rolls/sheets/${sheetId}/customers/${customerId}`));
const reorder = (sheetId, ids) => change(() => api.put(`/rolls/sheets/${sheetId}/order`, { customer_ids: ids }));
const assign = (sheetId, body) =>
  change(() => api.put(`/rolls/${roll.value}/sheets/${sheetId}/assignment?${periodQuery(period.value)}`, body));

// ════════ ⋯-menuen ════════
// Tre grupper: arbejdssedlen, rullet og kunden (C5 i Figma).
const firstName = (c) => c.name.split(' ')[0];

// Punkterne i ⋯-menuen ved en kunde. Står kunden på en seddel, er der også punkter til sedlen.
function menuFor(c, sheet = null) {
  const who = firstName(c);
  const sheetGroup = [];
  for (const other of data.value.sheets) {
    if (other.id === sheet?.id) continue;
    sheetGroup.push({
      title: sheet ? `Flyt til ${other.name}` : `Tilføj til ${other.name}`,
      text: sheet ? `${who} flyttes fra ${sheet.name} til ${other.name}.` : `${who} sættes sidst på sedlen.`,
      action: () => addToSheet(other.id, [c.id]),
    });
  }
  if (sheet) {
    sheetGroup.push({
      title: 'Fjern fra arbejdsseddel',
      text: `${who} kommer tilbage under "Uden arbejdsseddel".`,
      action: () => removeFromSheet(sheet.id, c.id),
    });
  }
  return [
    sheetGroup,
    [
      { title: `Spring over i ${month.value}`, text: `${who} pudses ikke i ${month.value}. Kan fortrydes.`, action: () => skip(c) },
      {
        title: 'Flyt til andet rul – permanent',
        text: `${who} hører fremover til et andet rul. Du bliver bedt om at bekræfte.`,
        action: () => (moving.value = { customer: c, roll: '' }),
      },
    ],
    [{ title: 'Vis kunde', text: `Se og ret ${who}s oplysninger.`, action: () => showCustomer(c.id) }],
  ];
}

// ⋯-menuen ved byens navn: flyt hele byen til et andet rul.
const townMenu = computed(() => [
  [
    {
      title: `Flyt ${town.value} til andet rul`,
      text: 'Alle kunder og sedler i byen flytter permanent. Du bliver bedt om at bekræfte.',
      action: () => (movingTown.value = ''),
    },
  ],
]);

// ════════ Spring over (kan fortrydes) ════════
const undo = ref(null); // kunden, der lige er sprunget over, så beskeden "Fortryd" kan vises

// Spring kunden over i måneden. Beskeden "Fortryd" vises bagefter.
async function skip(c) {
  await change(() => api.post(`/rolls/${roll.value}/skips?${periodQuery(period.value)}`, { customer_id: c.id }));
  undo.value = c;
}

// Fortryd, at kunden springes over.
function unskip(c) {
  if (undo.value?.id === c.id) undo.value = null;
  return change(() => api.delete(`/rolls/${roll.value}/skips/${c.id}?${periodQuery(period.value)}`));
}

// ════════ Flyt permanent: én kunde eller hele byen (kræver bekræftelse) ════════
// De rul, kunden eller byen kan flyttes til: alle andre end det, de er i nu.
const otherRolls = computed(() => {
  const result = [];
  for (const r of ROLLS) {
    if (r !== roll.value) result.push(r);
  }
  return result;
});
const moving = ref(null); // kunden, der skal flyttes, mens chefen bekræfter
const movingTown = ref(null); // det rul, hele byen skal flyttes til, mens chefen bekræfter

// Flytter kunden til et andet rul, når chefen har bekræftet. Hele kundekortet sendes med, fordi serveren gemmer alle felter på én gang.
async function confirmMove() {
  const { customer, roll: newRoll } = moving.value;
  await change(async () => {
    const { customer: full } = await api.get(`/customers/${customer.id}`);
    await api.put(`/customers/${customer.id}`, { ...full, roll: Number(newRoll) });
  });
  moving.value = null;
}

// Flyt hele byen med sedler til et andet rul, efter bekræftelsen.
async function confirmMoveTown() {
  const toRoll = Number(movingTown.value);
  await change(() => api.post(`/rolls/${roll.value}/towns/${encodeURIComponent(town.value)}/move`, { to_roll: toRoll }));
  if (!error.value) {
    movingTown.value = null;
    router.push(`/rul/${toRoll}/${encodeURIComponent(town.value)}?${periodQuery(period.value)}`);
  }
}

// ════════ Vis kunde: papkortet ovenpå siden ════════
const shownCustomer = ref(null); // kunden, der vises i dialogen, eller null

// Åbner kundedialogen for en kunde fra listen.
async function showCustomer(id) {
  shownCustomer.value = (await api.get(`/customers/${id}`)).customer;
}

// Datovælgeren kan kun vælge dage i rullets måned.
const monthStart = computed(() => `${period.value.year}-${String(period.value.month).padStart(2, '0')}-01`);
const monthEnd = computed(() => lastDayIso(period.value.year, period.value.month));

// Brødkrummerne øverst: måned › rul › by.
const crumbs = computed(() => [
  { label: month.value[0].toUpperCase() + month.value.slice(1), to: `/rul?${periodQuery(period.value)}` },
  { label: `${roll.value}. rul`, to: `/rul/${roll.value}?${periodQuery(period.value)}` },
  { label: town.value },
]);
</script>

<template>
  <div class="page">
    <p v-if="error && !data" class="error" role="alert">{{ error }}</p>

    <div v-if="data" class="layout">
      <section class="left" aria-labelledby="town-title">
        <BreadCrumbs :items="crumbs" />
        <div class="title">
          <h1 id="town-title">{{ town }}</h1>
          <MoreMenu :label="`Handlinger for ${town}`" :groups="townMenu" />
        </div>
        <p class="muted sub">
          {{ roll }}. rul i {{ month }} · {{ count(data.unplaced.length + placedCount, 'kunde', 'kunder') }} ·
          {{ count(data.sheets.length, 'arbejdsseddel', 'arbejdssedler') }}
        </p>
        <p v-if="error" class="error" role="alert">{{ error }}</p>

        <h2 class="section-title" :class="{ warn: data.unplaced.length }">
          Uden arbejdsseddel · {{ data.unplaced.length }}
        </h2>
        <p v-if="!data.unplaced.length" class="muted">Alle kunder i {{ town }} står på en arbejdsseddel.</p>
        <div v-else class="select-row">
          <p class="muted small">Markér kunderne, der skal på samme arbejdsseddel.</p>
          <AppButton v-if="data.unplaced.length > 1" variant="text" @click="toggleAll">
            {{ allSelected ? 'Fravælg alle' : 'Vælg alle' }}
          </AppButton>
        </div>

        <CustomerRow
          v-for="c in data.unplaced"
          :key="c.id"
          :customer="c"
          selectable
          :selected="selected.has(c.id)"
          :menu="menuFor(c)"
          @toggle="toggle(c.id)"
        />

        <!-- Kunderne på sedler fylder ikke, når der er nogen, der mangler (heuristisk evaluering, fund 51). -->
        <details v-if="placedCount" class="block" :open="!data.unplaced.length">
          <summary class="section-title">
            <ChevronRight :size="16" class="caret" aria-hidden="true" />
            På arbejdsseddel · {{ placedCount }}
            <span class="show">Vis</span>
          </summary>
          <template v-for="s in data.sheets" :key="s.id">
            <CustomerRow v-for="c in s.customer_list" :key="c.id" :customer="c" :sheet-name="s.name" :menu="menuFor(c, s)" />
          </template>
        </details>

        <!-- Sprunget over i måneden: kun en stille linje, fordi chefen sjældent skal gøre noget ved dem (C9 i Figma).
             "Vis" folder listen ud, så et spring kan fortrydes. -->
        <details v-if="data.skipped.length" class="skipped-list">
          <summary>
            {{ count(data.skipped.length, 'kunde', 'kunder') }} skal ikke pudses i {{ month }}.
            <span class="show">Vis</span>
          </summary>
          <div v-for="c in data.skipped" :key="c.id" class="skipped">
            <CustomerRow :customer="c" />
            <AppButton variant="text" :disabled="busy" @click="unskip(c)">Fortryd</AppButton>
          </div>
        </details>
      </section>

      <section class="right" aria-labelledby="sheets-title">
        <h2 id="sheets-title" class="panel-title">Arbejdssedler i {{ town }}</h2>
        <p v-if="!data.sheets.length && !selectedIds.length" class="muted">
          Ingen sedler endnu. Markér kunderne til venstre, så kommer de på en ny arbejdsseddel her.
        </p>

        <WorkSheetCard
          v-for="s in data.sheets"
          :key="s.id"
          :sheet="s"
          :workers="workers"
          :roll="roll"
          :approved="Boolean(data.approved_at)"
          can-edit
          :busy="busy"
          :min-date="monthStart"
          :max-date="monthEnd"
          :menu-for="menuFor"
          @reorder="(ids) => reorder(s.id, ids)"
          @assign="(body) => assign(s.id, body)"
        />

        <SheetDraft
          v-if="selectedIds.length"
          :name="nextSheetName"
          :roll="roll"
          :customers="selectedCustomers"
          :workers="workers"
          :min-date="monthStart"
          :max-date="monthEnd"
          :busy="busy"
          @save="createSheet"
          @cancel="selected = new Set()"
        >
          <p v-if="data.sheets.length" class="add">
            Eller tilføj til
            <AppButton
              v-for="s in data.sheets"
              :key="s.id"
              variant="text"
              :disabled="busy"
              @click="addToSheet(s.id)"
            >
              {{ s.name }}
            </AppButton>
          </p>
        </SheetDraft>
      </section>
    </div>

    <UndoToast
      v-if="undo"
      :key="undo.id"
      floating
      :text="`${undo.name} springes over i ${month}.`"
      @undo="unskip(undo)"
      @expire="undo = null"
    />

    <ConfirmDialog
      v-if="moving"
      :title="`Flyt ${moving.customer.name} til et andet rul permanent?`"
      confirm-label="Flyt permanent"
      :disabled="!moving.roll || busy"
      @confirm="confirmMove"
      @cancel="moving = null"
    >
      <p class="muted">
        {{ firstName(moving.customer) }} tages af sin arbejdsseddel og hører fremover til det nye rul. Kunden skal placeres på en seddel der.
      </p>
      <SelectField id="move-roll" v-model="moving.roll" label="Nyt rul" required>
        <option value="" disabled>Vælg rul</option>
        <option v-for="r in otherRolls" :key="r" :value="r">{{ rollName(r) }}</option>
      </SelectField>
    </ConfirmDialog>

    <ConfirmDialog
      v-if="movingTown !== null"
      :title="`Flyt hele ${town} til et andet rul?`"
      confirm-label="Flyt byen permanent"
      :disabled="!movingTown || busy"
      @confirm="confirmMoveTown"
      @cancel="movingTown = null"
    >
      <p class="muted">
        Alle kunder og arbejdssedler i {{ town }} i {{ roll }}. rul flytter permanent, også kunder, der ikke skal pudses i
        {{ month }}. Rækkefølgen på sedlerne bliver bevaret.
      </p>
      <SelectField id="town-roll" v-model="movingTown" label="Nyt rul" required>
        <option value="" disabled>Vælg rul</option>
        <option v-for="r in otherRolls" :key="r" :value="r">{{ rollName(r) }}</option>
      </SelectField>
    </ConfirmDialog>

    <CustomerDialog v-if="shownCustomer" :customer="shownCustomer" @close="shownCustomer = null" @saved="shownCustomer = null; load()" />
  </div>
</template>

<style scoped>
/* To kolonner. Højre kolonne er et panel med en streg til venstre, der går hele vejen ned. */
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 40px;
  min-height: calc(100vh - 112px);
}

.right {
  margin: -48px 0 -64px;
  padding: var(--space-12) 0 var(--space-16) 40px;
  border-left: 1px solid var(--line);
}

.title {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-4);
}

.sub {
  margin: var(--space-2) 0 40px;
}

.section-title {
  font-size: var(--text-sm);
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--ink-2);
  margin-bottom: var(--space-3);
}

.section-title.warn {
  color: var(--warn);
}

.panel-title {
  margin-bottom: var(--space-5);
  font-size: var(--text-xl);
  font-weight: 600;
}

.small {
  font-size: var(--text-sm);
}

.block {
  margin-top: var(--space-4);
}

.block summary {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) 0;
  cursor: pointer;
  list-style: none;
}

.block summary::-webkit-details-marker {
  display: none;
}

.caret {
  transition: transform 0.15s ease-out;
}

.block[open] .caret {
  transform: rotate(90deg);
}

.show {
  color: var(--accent);
  text-transform: none;
  letter-spacing: 0;
  font-size: var(--text-md);
}

.block[open] .show {
  display: none;
}

.add {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1);
  margin: 0;
  font-size: var(--text-md);
  color: var(--ink-2);
}

.select-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.select-row p {
  margin: 0;
}

.skipped-list {
  margin-top: var(--space-2);
  padding-top: var(--space-2);
  border-top: 1px solid var(--line);
}

.skipped-list summary {
  font-size: var(--text-sm);
  color: var(--ink-2);
  cursor: pointer;
  list-style: none;
}

.skipped-list summary::-webkit-details-marker {
  display: none;
}

.skipped-list[open] .show {
  display: none;
}

.skipped {
  display: flex;
  align-items: center;
}

.skipped > :first-child {
  flex: 1;
}

@media (max-width: 1000px) {
  .layout {
    grid-template-columns: 1fr;
  }

  .right {
    margin: 0;
    padding: var(--space-6) 0 0;
    border-left: 0;
    border-top: 1px solid var(--line);
  }
}
</style>
