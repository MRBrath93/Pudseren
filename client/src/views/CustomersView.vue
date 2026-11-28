<script setup>
// Side: Kunder (C8 i Figma). Kundekartoteket: søg, filtrér på rul og find kort, der mangler
// oplysninger, mens papkortene bliver tastet ind (heuristisk evaluering, fund 30).
import { computed, onMounted, ref, watch } from 'vue';
import { KeyRound, Plus } from '@lucide/vue';
import { api } from '../api.js';
import { useAuth } from '../composables/useAuth.js';
import { missingText, monthsText, priceText } from '../lib/customers.js';
import ChipGroup from '../components/molecules/ChipGroup.vue';
import SearchField from '../components/molecules/SearchField.vue';
import CustomerDialog from '../components/organisms/CustomerDialog.vue';

const auth = useAuth();

const customers = ref([]);
const missingCount = ref(0);
const loading = ref(true);
const error = ref('');
const search = ref('');
const filter = ref('Alle');
const open = ref(null); // { customer } når dialogen er åben. customer = null er en ny kunde.

const MISSING = 'Mangler oplysninger';
const filters = computed(() => ['Alle', 'Rul 1.', 'Rul 6.', 'Rul 15.', 'Rul 24.', `${MISSING} · ${missingCount.value}`]);

// Søgning og filter sendes til serveren. Søgningen venter lidt, så der ikke spørges ved hvert tastetryk.
let timer = null;
async function load() {
  error.value = '';
  const params = new URLSearchParams();
  if (search.value.trim()) params.set('search', search.value.trim());
  const roll = filter.value.match(/^Rul (\d+)\./);
  if (roll) params.set('roll', roll[1]);
  if (filter.value.startsWith(MISSING)) params.set('missing', '1');
  try {
    const [list, missing] = await Promise.all([
      api.get(`/customers?${params}`),
      api.get('/customers?missing=1'),
    ]);
    customers.value = list.customers;
    missingCount.value = missing.customers.length;
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}
onMounted(load);
watch(filter, load);
watch(search, () => {
  clearTimeout(timer);
  timer = setTimeout(load, 250);
});

// Chippen for "Mangler oplysninger" skifter tekst, når tallet ændrer sig. Valget skal følge med.
watch(missingCount, (n) => {
  if (filter.value.startsWith(MISSING)) filter.value = `${MISSING} · ${n}`;
});

function town(c) {
  return c.district ? ` (${c.district})` : '';
}

async function saved(options = {}) {
  await load();
  if (options.keepOpen && open.value?.customer) {
    open.value = { customer: customers.value.find((c) => c.id === open.value.customer.id) ?? null };
  } else {
    open.value = null;
  }
}
</script>

<template>
  <div class="page">
    <div class="top">
      <h1>Kunder.</h1>
      <button v-if="!auth.isDemo.value" class="btn btn-primary" type="button" @click="open = { customer: null }">
        <Plus :size="20" aria-hidden="true" /> Ny kunde
      </button>
    </div>

    <div class="tools">
      <SearchField v-model="search" label="Søg på navn, adresse eller by" />
      <ChipGroup v-model="filter" :options="filters" label="Filter" />
    </div>

    <p v-if="loading" class="muted">Henter kunder …</p>
    <p v-else-if="error" class="error" role="alert">{{ error }}</p>
    <p v-else-if="!customers.length" class="muted">Ingen kunder{{ search || filter !== 'Alle' ? ' med det filter' : '' }}.</p>

    <table v-else class="table">
      <thead>
        <tr>
          <th scope="col">Kunde</th>
          <th scope="col">Rul</th>
          <th scope="col">Måneder</th>
          <th scope="col">Ude / inde</th>
          <th scope="col"><span class="visually-hidden">Nøglekode</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="c in customers" :key="c.id" :class="{ missing: c.missing_info }">
          <td>
            <button class="name" type="button" @click="open = { customer: c }">{{ c.name }}</button>
            <span class="muted addr">{{ c.address }}, {{ c.postal_code }} {{ c.city }}{{ town(c) }}</span>
            <span v-if="c.missing_info" class="flag">{{ missingText(c) }}</span>
          </td>
          <td>{{ c.roll ? `${c.roll}.` : '–' }}</td>
          <td>{{ monthsText(c.months) || '–' }}</td>
          <td class="nowrap">{{ priceText(c.price_outside) }} / {{ priceText(c.price_inside) }}</td>
          <td><KeyRound v-if="c.has_key_code" :size="18" aria-label="Har nøglekode" /></td>
        </tr>
      </tbody>
    </table>

    <CustomerDialog
      v-if="open"
      :key="open.customer?.id ?? 'ny'"
      :customer="open.customer"
      :read-only="auth.isDemo.value"
      @close="open = null"
      @saved="saved"
    />
  </div>
</template>

<style scoped>
.top {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 16px;
  margin-bottom: 24px;
}

.tools {
  display: grid;
  gap: 16px;
  margin-bottom: 24px;
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
}

th {
  padding: 8px 12px 8px 0;
  border-bottom: 1px solid var(--line);
  color: var(--ink-2);
  font-size: 0.8rem;
  font-weight: 600;
  text-align: left;
}

td {
  padding: 12px 12px 12px 0;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}

.name {
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-weight: 700;
  color: var(--ink);
  text-align: left;
  cursor: pointer;
}

.name:hover {
  color: var(--accent);
  text-decoration: underline;
}

.addr {
  display: block;
}

.flag {
  display: inline-block;
  margin-top: 4px;
  padding: 2px 10px;
  border-radius: 999px;
  background: #fdf0e6;
  color: #8a3d06;
  font-size: 0.75rem;
  font-weight: 600;
}

.nowrap {
  white-space: nowrap;
}

@media (max-width: 700px) {
  th:nth-child(3),
  td:nth-child(3) {
    display: none;
  }
}
</style>
