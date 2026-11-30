<script setup>
// Side: Én by i et rul (C4 i Figma). Her laves arbejdssedlerne.
// Venstre: kunderne uden seddel, som chefen markerer og samler på en seddel.
// Højre: sedlerne med kunderne i rækkefølge og hvem der tager dem hvilken dag (WorkSheetCard).
// Siden henter data og sætter molekyler og organismer sammen. Udseendet ligger i komponenterne.
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ChevronRight } from '@lucide/vue';
import { api } from '../api.js';
import { useAuth } from '../composables/useAuth.js';
import { count, lastDayIso, monthName, periodFrom, periodQuery } from '../lib/months.js';
import BreadCrumbs from '../components/molecules/BreadCrumbs.vue';
import ConfirmDialog from '../components/molecules/ConfirmDialog.vue';
import CustomerRow from '../components/molecules/CustomerRow.vue';
import MoreMenu from '../components/molecules/MoreMenu.vue';
import UndoToast from '../components/molecules/UndoToast.vue';
import CustomerDialog from '../components/organisms/CustomerDialog.vue';
import WorkSheetCard from '../components/organisms/WorkSheetCard.vue';

const route = useRoute();
const router = useRouter();
const auth = useAuth();
const canEdit = computed(() => !auth.isDemo.value);

const period = computed(() => periodFrom(route.query));
const roll = computed(() => Number(route.params.roll));
const town = computed(() => route.params.town);
const month = computed(() => monthName(period.value.month));

const data = ref(null);
const workers = ref([]);
const error = ref('');
const busy = ref(false);
const selected = ref(new Set());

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
function toggle(id) {
  const next = new Set(selected.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  selected.value = next;
}

const selectedIds = computed(() => data.value?.unplaced.filter((c) => selected.value.has(c.id)).map((c) => c.id) ?? []);
const placedCount = computed(() => data.value?.sheets.reduce((sum, s) => sum + s.customer_list.length, 0) ?? 0);

const createSheet = () =>
  change(() => api.post(`/rolls/${roll.value}/sheets`, { town: town.value, customer_ids: selectedIds.value }));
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

function menuFor(c, sheet = null) {
  const who = firstName(c);
  const sheetGroup = data.value.sheets
    .filter((other) => other.id !== sheet?.id)
    .map((other) => ({
      title: sheet ? `Flyt til ${other.name}` : `Tilføj til ${other.name}`,
      text: sheet ? `${who} flyttes fra ${sheet.name} til ${other.name}.` : `${who} sættes sidst på sedlen.`,
      action: () => addToSheet(other.id, [c.id]),
    }));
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
const undo = ref(null);

async function skip(c) {
  await change(() => api.post(`/rolls/${roll.value}/skips?${periodQuery(period.value)}`, { customer_id: c.id }));
  undo.value = c;
}

function unskip(c) {
  if (undo.value?.id === c.id) undo.value = null;
  return change(() => api.delete(`/rolls/${roll.value}/skips/${c.id}?${periodQuery(period.value)}`));
}

// ════════ Flyt permanent: én kunde eller hele byen (kræver bekræftelse) ════════
const otherRolls = computed(() => [1, 6, 15, 24].filter((r) => r !== roll.value));
const moving = ref(null);
const movingTown = ref(null);

async function confirmMove() {
  const { customer, roll: newRoll } = moving.value;
  await change(async () => {
    const { customer: full } = await api.get(`/customers/${customer.id}`);
    await api.put(`/customers/${customer.id}`, { ...full, roll: Number(newRoll) });
  });
  moving.value = null;
}

async function confirmMoveTown() {
  const toRoll = Number(movingTown.value);
  await change(() => api.post(`/rolls/${roll.value}/towns/${encodeURIComponent(town.value)}/move`, { to_roll: toRoll }));
  if (!error.value) {
    movingTown.value = null;
    router.push(`/rul/${toRoll}/${encodeURIComponent(town.value)}?${periodQuery(period.value)}`);
  }
}

// ════════ Vis kunde: papkortet ovenpå siden ════════
const shownCustomer = ref(null);

async function showCustomer(id) {
  shownCustomer.value = (await api.get(`/customers/${id}`)).customer;
}

// Datovælgeren kan kun vælge dage i rullets måned.
const monthStart = computed(() => `${period.value.year}-${String(period.value.month).padStart(2, '0')}-01`);
const monthEnd = computed(() => lastDayIso(period.value.year, period.value.month));

const crumbs = computed(() => [
  { label: month.value[0].toUpperCase() + month.value.slice(1), to: `/rul?${periodQuery(period.value)}` },
  { label: `Rul ${roll.value}.`, to: `/rul/${roll.value}?${periodQuery(period.value)}` },
  { label: town.value },
]);
</script>

<template>
  <div class="page">
    <BreadCrumbs :items="crumbs" />
    <div class="title">
      <h1>{{ town }}</h1>
      <MoreMenu v-if="canEdit && data" :label="`Handlinger for ${town}`" :groups="townMenu" />
    </div>
    <p v-if="data" class="muted sub">
      Rul {{ roll }}. · {{ count(data.unplaced.length + placedCount, 'kunde', 'kunder') }} ·
      {{ count(data.sheets.length, 'arbejdsseddel', 'arbejdssedler') }}
    </p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <div v-if="data" class="layout">
      <section aria-labelledby="unplaced-title">
        <h2 id="unplaced-title" class="section-title" :class="{ warn: data.unplaced.length }">
          Uden arbejdsseddel · {{ data.unplaced.length }}
        </h2>
        <p v-if="!data.unplaced.length" class="muted">Alle kunder i {{ town }} står på en arbejdsseddel.</p>

        <CustomerRow
          v-for="c in data.unplaced"
          :key="c.id"
          :customer="c"
          :selectable="canEdit"
          :selected="selected.has(c.id)"
          :menu="canEdit ? menuFor(c) : null"
          @toggle="toggle(c.id)"
        />

        <div v-if="canEdit && selectedIds.length" class="actions">
          <button class="btn btn-primary" type="button" :disabled="busy" @click="createSheet">
            Opret ny arbejdsseddel med {{ count(selectedIds.length, 'kunde', 'kunder') }}
          </button>
          <button v-for="s in data.sheets" :key="s.id" class="btn" type="button" :disabled="busy" @click="addToSheet(s.id)">
            Tilføj til {{ s.name }}
          </button>
        </div>

        <!-- Kunderne på sedler fylder ikke, når der er nogen, der mangler (heuristisk evaluering, fund 51). -->
        <details v-if="placedCount" class="block" :open="!data.unplaced.length">
          <summary class="section-title">På arbejdsseddel · {{ placedCount }}</summary>
          <template v-for="s in data.sheets" :key="s.id">
            <CustomerRow v-for="c in s.customer_list" :key="c.id" :customer="c" :sheet-name="s.name" :menu="canEdit ? menuFor(c, s) : null" />
          </template>
        </details>

        <section v-if="data.skipped.length" class="block" aria-labelledby="skipped-title">
          <h2 id="skipped-title" class="section-title">Sprunget over i {{ month }} · {{ data.skipped.length }}</h2>
          <div v-for="c in data.skipped" :key="c.id" class="skipped">
            <CustomerRow :customer="c" :show-work="false" />
            <button v-if="canEdit" class="btn btn-text" type="button" :disabled="busy" @click="unskip(c)">Fortryd</button>
          </div>
        </section>
      </section>

      <section aria-labelledby="sheets-title">
        <h2 id="sheets-title" class="section-title">Arbejdssedler i {{ town }}</h2>
        <p v-if="!data.sheets.length" class="muted">Ingen sedler endnu. Markér kunderne til venstre, og opret en arbejdsseddel.</p>

        <WorkSheetCard
          v-for="s in data.sheets"
          :key="s.id"
          :sheet="s"
          :workers="workers"
          :roll="roll"
          :approved="Boolean(data.approved_at)"
          :can-edit="canEdit"
          :busy="busy"
          :min-date="monthStart"
          :max-date="monthEnd"
          :menu-for="menuFor"
          @reorder="(ids) => reorder(s.id, ids)"
          @assign="(body) => assign(s.id, body)"
        />

        <RouterLink :to="`/rul/${roll}?${periodQuery(period)}`" class="back">
          Tilbage til rul {{ roll }}. <ChevronRight :size="16" aria-hidden="true" />
        </RouterLink>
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
      <div class="field">
        <label for="move-roll">Nyt rul</label>
        <select id="move-roll" v-model="moving.roll" required>
          <option value="" disabled>Vælg rul</option>
          <option v-for="r in otherRolls" :key="r" :value="r">Rul {{ r }}.</option>
        </select>
      </div>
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
        Alle kunder og arbejdssedler i {{ town }} i rul {{ roll }}. flytter permanent, også kunder, der ikke skal pudses i
        {{ month }}. Rækkefølgen på sedlerne bliver bevaret.
      </p>
      <div class="field">
        <label for="town-roll">Nyt rul</label>
        <select id="town-roll" v-model="movingTown" required>
          <option value="" disabled>Vælg rul</option>
          <option v-for="r in otherRolls" :key="r" :value="r">Rul {{ r }}.</option>
        </select>
      </div>
    </ConfirmDialog>

    <CustomerDialog v-if="shownCustomer" :customer="shownCustomer" :read-only="!canEdit" @close="shownCustomer = null" @saved="shownCustomer = null; load()" />
  </div>
</template>

<style scoped>
.title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sub {
  margin: 8px 0 32px;
}

.layout {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 40px;
  align-items: start;
}

.section-title {
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--ink-2);
  margin-bottom: 12px;
}

.section-title.warn {
  color: #b4530a;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 16px 0;
}

.block {
  margin-top: 32px;
}

.block summary {
  cursor: pointer;
}

.skipped {
  display: flex;
  align-items: center;
}

.skipped > :first-child {
  flex: 1;
}

.back {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--accent);
  font-weight: 600;
  text-decoration: none;
}

@media (max-width: 1000px) {
  .layout {
    grid-template-columns: 1fr;
  }
}
</style>
