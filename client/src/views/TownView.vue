<script setup>
// Side: Én by i et rul (C4 i Figma). Her laves arbejdssedlerne.
// Venstre: kunderne uden seddel, som chefen markerer og samler på en seddel.
// Højre: sedlerne med kunderne i rækkefølge og hvem der tager dem hvilken dag.
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { ArrowDown, ArrowUp, ChevronRight, KeyRound, X } from '@lucide/vue';
import { api } from '../api.js';
import { useAuth } from '../composables/useAuth.js';
import { count, monthName, periodFrom, periodQuery, shortDate } from '../lib/months.js';
import BreadCrumbs from '../components/molecules/BreadCrumbs.vue';
import StatusLine from '../components/molecules/StatusLine.vue';

const route = useRoute();
const auth = useAuth();
const canEdit = computed(() => !auth.isDemo.value);

const period = computed(() => periodFrom(route.query));
const roll = computed(() => Number(route.params.roll));
const town = computed(() => route.params.town);

const data = ref(null);
const workers = ref([]);
const error = ref('');
const busy = ref(false);
const selected = ref(new Set());
// Udfyldt formular for medarbejder og dag pr. seddel, før den gemmes.
const forms = ref({});

async function load() {
  error.value = '';
  try {
    const [town_, workers_] = await Promise.all([
      api.get(`/rolls/${roll.value}/towns/${encodeURIComponent(town.value)}?${periodQuery(period.value)}`),
      api.get('/rolls/workers'),
    ]);
    data.value = town_;
    workers.value = workers_.workers;
    selected.value = new Set();
    forms.value = {};
    for (const sheet of town_.sheets) {
      forms.value[sheet.id] = {
        // Den gemte medarbejder, ellers den foreslåede fra sidste gang.
        worker_id: sheet.worker_id ?? sheet.suggested_worker_id ?? '',
        work_date: sheet.work_date ?? '',
        day_order: sheet.day_order ?? 1,
      };
    }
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

function toggle(id) {
  const next = new Set(selected.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  selected.value = next;
}

const selectedIds = computed(() => data.value?.unplaced.filter((c) => selected.value.has(c.id)).map((c) => c.id) ?? []);

const createSheet = () =>
  change(() => api.post(`/rolls/${roll.value}/sheets`, { town: town.value, customer_ids: selectedIds.value }));

const addToSheet = (sheetId) =>
  change(() => api.post(`/rolls/sheets/${sheetId}/customers`, { customer_ids: selectedIds.value }));

const removeFromSheet = (sheetId, customerId) =>
  change(() => api.delete(`/rolls/sheets/${sheetId}/customers/${customerId}`));

// Flyt en kunde én plads op eller ned. Pilene er et alternativ til at trække, som også virker med tastaturet.
function move(sheet, index, step) {
  const ids = sheet.customer_list.map((c) => c.id);
  const [id] = ids.splice(index, 1);
  ids.splice(index + step, 0, id);
  return change(() => api.put(`/rolls/sheets/${sheet.id}/order`, { customer_ids: ids }));
}

function saveAssignment(sheetId) {
  const form = forms.value[sheetId];
  return change(() =>
    api.put(`/rolls/${roll.value}/sheets/${sheetId}/assignment?${periodQuery(period.value)}`, {
      worker_id: form.worker_id ? Number(form.worker_id) : null,
      work_date: form.work_date || null,
      day_order: Number(form.day_order) || 1,
    }),
  );
}

function workerName(id) {
  return workers.value.find((w) => w.id === Number(id))?.name ?? '';
}

// Første og sidste dag i måneden, så datovælgeren kun kan vælge dage i rullets måned.
const monthStart = computed(() => `${period.value.year}-${String(period.value.month).padStart(2, '0')}-01`);
const monthEnd = computed(() => {
  const last = new Date(period.value.year, period.value.month, 0).getDate();
  return `${period.value.year}-${String(period.value.month).padStart(2, '0')}-${last}`;
});

const crumbs = computed(() => [
  { label: monthName(period.value.month)[0].toUpperCase() + monthName(period.value.month).slice(1), to: `/rul?${periodQuery(period.value)}` },
  { label: `Rul ${roll.value}.`, to: `/rul/${roll.value}?${periodQuery(period.value)}` },
  { label: town.value },
]);

const placedCount = computed(() => data.value?.sheets.reduce((sum, s) => sum + s.customer_list.length, 0) ?? 0);

function badge(customer) {
  if (customer.outside && customer.inside) return 'Ude + inde';
  return customer.inside ? 'Inde' : 'Ude';
}
</script>

<template>
  <div class="page">
    <BreadCrumbs :items="crumbs" />
    <h1>{{ town }}</h1>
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

        <ul class="list">
          <li v-for="c in data.unplaced" :key="c.id">
            <label class="row">
              <input v-if="canEdit" type="checkbox" :checked="selected.has(c.id)" @change="toggle(c.id)" />
              <span class="who">
                <strong>{{ c.name }}</strong>
                <span class="muted">{{ c.address }}, {{ c.postal_code }} {{ c.city }}</span>
              </span>
              <span class="tags">
                <span v-if="c.has_key_code" class="tag"><KeyRound :size="14" aria-hidden="true" /> Kode</span>
                <span class="tag soft">{{ badge(c) }}</span>
              </span>
            </label>
          </li>
        </ul>

        <div v-if="canEdit && selectedIds.length" class="actions">
          <button class="btn btn-primary" type="button" :disabled="busy" @click="createSheet">
            Opret ny arbejdsseddel med {{ count(selectedIds.length, 'kunde', 'kunder') }}
          </button>
          <button v-for="s in data.sheets" :key="s.id" class="btn" type="button" :disabled="busy" @click="addToSheet(s.id)">
            Tilføj til {{ s.name }}
          </button>
        </div>

        <!-- Kunderne på sedler fylder ikke, når der er nogen, der mangler (heuristisk evaluering, fund 51). -->
        <details v-if="placedCount" class="placed" :open="!data.unplaced.length">
          <summary class="section-title">På arbejdsseddel · {{ placedCount }}</summary>
          <ul class="list">
            <template v-for="s in data.sheets" :key="s.id">
              <li v-for="c in s.customer_list" :key="c.id" class="row">
                <span class="who">
                  <strong>{{ c.name }}</strong>
                  <span class="muted">{{ c.address }}</span>
                </span>
                <span class="tag soft">{{ s.name }}</span>
              </li>
            </template>
          </ul>
        </details>
      </section>

      <section aria-labelledby="sheets-title">
        <h2 id="sheets-title" class="section-title">Arbejdssedler i {{ town }}</h2>
        <p v-if="!data.sheets.length" class="muted">
          Ingen sedler endnu. Markér kunderne til venstre, og opret en arbejdsseddel.
        </p>

        <article v-for="s in data.sheets" :key="s.id" class="card sheet">
          <header class="sheet-head">
            <h3>{{ s.name }}</h3>
            <span class="muted">{{ count(s.customer_list.length, 'kunde', 'kunder') }}</span>
          </header>

          <ol class="order">
            <li v-for="(c, i) in s.customer_list" :key="c.id">
              <span class="pos">{{ i + 1 }}</span>
              <span class="who"><strong>{{ c.name }}</strong><span class="muted">{{ c.address }}</span></span>
              <span v-if="canEdit" class="tools">
                <button class="icon" type="button" :disabled="busy || i === 0" :aria-label="`Flyt ${c.name} op`" @click="move(s, i, -1)">
                  <ArrowUp :size="16" aria-hidden="true" />
                </button>
                <button class="icon" type="button" :disabled="busy || i === s.customer_list.length - 1" :aria-label="`Flyt ${c.name} ned`" @click="move(s, i, 1)">
                  <ArrowDown :size="16" aria-hidden="true" />
                </button>
                <button class="icon" type="button" :disabled="busy" :aria-label="`Fjern ${c.name} fra sedlen`" @click="removeFromSheet(s.id, c.id)">
                  <X :size="16" aria-hidden="true" />
                </button>
              </span>
            </li>
          </ol>

          <form v-if="canEdit" class="assign" @submit.prevent="saveAssignment(s.id)">
            <div class="field">
              <label :for="`worker-${s.id}`">
                Medarbejder
                <span v-if="!s.worker_id && s.suggested_worker_id" class="suggested">foreslået fra sidste gang</span>
              </label>
              <select :id="`worker-${s.id}`" v-model="forms[s.id].worker_id">
                <option value="">Vælg medarbejder</option>
                <option v-for="w in workers" :key="w.id" :value="w.id">{{ w.name }}</option>
              </select>
            </div>
            <div class="field">
              <label :for="`date-${s.id}`">Dag</label>
              <input :id="`date-${s.id}`" v-model="forms[s.id].work_date" type="date" :min="monthStart" :max="monthEnd" />
            </div>
            <div class="field small-field">
              <label :for="`order-${s.id}`">Nr. på dagen</label>
              <input :id="`order-${s.id}`" v-model="forms[s.id].day_order" type="number" min="1" max="20" />
            </div>
            <button class="btn btn-primary" type="submit" :disabled="busy">Gem dag og medarbejder</button>
          </form>

          <footer class="sheet-foot">
            <StatusLine v-if="s.worker_id && s.work_date">
              Tildelt {{ s.worker_name }} · {{ shortDate(s.work_date) }}
            </StatusLine>
            <StatusLine v-else tone="warn">Mangler medarbejder og dag</StatusLine>
            <span class="muted small">
              <template v-if="data.approved_at">Sendt til {{ s.worker_name || workerName(forms[s.id]?.worker_id) }}s telefon.</template>
              <template v-else>Sendes til medarbejderens telefon, når rul {{ roll }}. er godkendt.</template>
            </span>
          </footer>
        </article>

        <RouterLink :to="`/rul/${roll}?${periodQuery(period)}`" class="back">
          Tilbage til rul {{ roll }}. <ChevronRight :size="16" aria-hidden="true" />
        </RouterLink>
      </section>
    </div>
  </div>
</template>

<style scoped>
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

.list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
}

.row input {
  width: 20px;
  height: 20px;
  accent-color: var(--accent);
}

.who {
  display: grid;
  flex: 1;
  min-width: 0;
  font-size: 0.9rem;
}

.tags {
  display: flex;
  gap: 6px;
}

.tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 10px;
  border-radius: 999px;
  border: 1px solid var(--line);
  font-size: 0.75rem;
  white-space: nowrap;
}

.tag.soft {
  border-color: transparent;
  background: var(--accent-container);
  color: var(--accent);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 16px 0;
}

.placed {
  margin-top: 32px;
}

.placed summary {
  cursor: pointer;
}

.sheet {
  padding: 0;
  overflow: hidden;
  margin-bottom: 24px;
}

.sheet-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: 16px 20px;
  background: #124b64;
  background: linear-gradient(135deg in oklch, #246582, #013346);
  color: #fff;
}

.sheet-head h3 {
  margin: 0;
  font-size: 1.125rem;
}

.sheet-head .muted {
  color: rgb(255 255 255 / 0.8);
}

.order {
  margin: 0;
  padding: 8px 20px;
  list-style: none;
}

.order li {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
}

.pos {
  width: 24px;
  font-weight: 700;
  color: var(--ink-2);
}

.tools {
  display: flex;
  gap: 2px;
}

.icon {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--ink-2);
  cursor: pointer;
}

.icon:hover:not(:disabled) {
  background: var(--soft);
  color: var(--ink);
}

.icon:disabled {
  opacity: 0.3;
  cursor: default;
}

.assign {
  display: grid;
  grid-template-columns: 1fr 1fr 110px;
  gap: 12px;
  align-items: end;
  padding: 16px 20px;
  border-top: 1px solid var(--line);
}

.assign .btn {
  grid-column: 1 / -1;
}

.suggested {
  margin-left: 6px;
  font-weight: 500;
  color: var(--accent);
}

.sheet-foot {
  display: grid;
  gap: 4px;
  padding: 12px 20px 16px;
  background: var(--soft);
  font-size: 0.875rem;
}

.small {
  font-size: 0.8rem;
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
  .layout,
  .assign {
    grid-template-columns: 1fr;
  }
}
</style>
