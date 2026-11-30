<script setup>
// Side: Kunder (C8 i Figma). Kundekartoteket: søg, filtrér på rul og find kort, der mangler
// oplysninger, mens papkortene bliver tastet ind (heuristisk evaluering, fund 30).
import { computed, onMounted, ref, watch } from 'vue';
import { PhPlus } from '@phosphor-icons/vue';
import { api } from '../api.js';
import { useAuth } from '../composables/useAuth.js';
import ChipGroup from '../components/molecules/ChipGroup.vue';
import SearchField from '../components/molecules/SearchField.vue';
import CustomerDialog from '../components/organisms/CustomerDialog.vue';
import CustomerTable from '../components/organisms/CustomerTable.vue';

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
        <PhPlus weight="duotone" :size="20" aria-hidden="true" /> Ny kunde
      </button>
    </div>

    <div class="tools">
      <SearchField v-model="search" label="Søg på navn, adresse eller by" />
      <ChipGroup v-model="filter" :options="filters" label="Filter" />
    </div>

    <p v-if="loading" class="muted">Henter kunder …</p>
    <p v-else-if="error" class="error" role="alert">{{ error }}</p>
    <p v-else-if="!customers.length" class="muted">Ingen kunder{{ search || filter !== 'Alle' ? ' med det filter' : '' }}.</p>

    <CustomerTable v-else :customers="customers" @open="(c) => (open = { customer: c })" />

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

</style>
