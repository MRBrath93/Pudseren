<script setup>
// Side: Kunder (C8 i Figma). Kundekartoteket: søg, filtrér på rul og find kort, der mangler
// oplysninger, mens papkortene bliver tastet ind (heuristisk evaluering, fund 30).
import { computed, onMounted, ref, watch } from 'vue';
import { PhPlus } from '@phosphor-icons/vue';
import { api } from '../api.js';
import { count } from '../lib/months.js';
import { useAuth } from '../composables/useAuth.js';
import ChipGroup from '../components/molecules/ChipGroup.vue';
import SearchField from '../components/molecules/SearchField.vue';
import CustomerDialog from '../components/organisms/CustomerDialog.vue';
import CustomerTable from '../components/organisms/CustomerTable.vue';

const auth = useAuth();

const customers = ref([]);
const total = ref(0);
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
    // Tre ting på én gang: listen med filteret, de kort, der mangler noget, og alle kunder til tallet øverst.
    const [list, missing, all] = await Promise.all([
      api.get(`/customers?${params}`),
      api.get('/customers?missing=1'),
      params.size ? api.get('/customers') : null,
    ]);
    customers.value = list.customers;
    missingCount.value = missing.customers.length;
    total.value = (all ?? list).customers.length;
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
    <!-- Blå top som på bunkerne, så siden føles som en del af samme app (C8 i Figma). -->
    <header class="top">
      <div>
        <h1>Kunder</h1>
        <p v-if="!loading">
          {{ total }} kunder i alt<template v-if="missingCount"> · {{ missingCount }} mangler oplysninger</template>
        </p>
      </div>
      <button v-if="!auth.isDemo.value" class="btn new" type="button" @click="open = { customer: null }">
        <PhPlus :size="18" aria-hidden="true" /> Ny kunde
      </button>
    </header>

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
  align-items: center;
  gap: 16px;
  margin: -16px -24px 24px;
  padding: 32px;
  border-radius: 24px;
  background: #124b64;
  background: linear-gradient(135deg in oklch, #246582, #013346);
  color: #fff;
}

.top h1 {
  font-size: clamp(2.5rem, 4vw, 3rem);
  letter-spacing: -0.02em;
}

.top p {
  margin: 8px 0 0;
  color: rgb(255 255 255 / 0.8);
}

.new {
  min-height: 48px;
  border: 0;
  border-radius: 12px;
  background: #fff;
  color: var(--accent);
}

.new:hover {
  background: var(--accent-container);
}

/* Søgning og filtre på én linje, når der er plads. */
.tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px 20px;
  margin: 32px 0 24px;
}

.tools > :first-child {
  flex: 0 1 360px;
}

/* Filteret "Mangler oplysninger" er orange, så det er let at finde, når der er kort at gøre færdige. */
.tools :deep(.chip:last-child:not([aria-pressed='true'])) {
  border-color: #e8a46a;
  background: #fdf0e6;
  color: #8a3d06;
}

</style>
