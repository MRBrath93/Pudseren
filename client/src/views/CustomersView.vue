<script setup>
// Side: Kunder (C8 i Figma). Kundekartoteket: søg, filtrér på rul og find kort, der mangler
// oplysninger, mens papkortene bliver tastet ind (heuristisk evaluering, fund 30).
import { computed, onMounted, ref, watch } from 'vue';
import { PhPlus } from '@phosphor-icons/vue';
import { api } from '../api.js';
import { ROLLS, rollName } from '../lib/rolls.js';
import ChipGroup from '../components/molecules/ChipGroup.vue';
import SearchField from '../components/molecules/SearchField.vue';
import CustomerDialog from '../components/organisms/CustomerDialog.vue';
import CustomerTable from '../components/organisms/CustomerTable.vue';
import PageBanner from '../components/organisms/PageBanner.vue';

const customers = ref([]); // kunderne, der passer til søgning og filter
const total = ref(0); // alle kunder, til tallet øverst
const missingCount = ref(0); // kort, der mangler oplysninger
const loading = ref(true);
const error = ref('');
const search = ref('');
const filter = ref('Alle');
const open = ref(null); // { customer } når dialogen er åben. customer = null er en ny kunde.

// Filtrene over listen: Alle, de fire rul og "Mangler oplysninger" med antallet.
const MISSING = 'Mangler oplysninger';
const filters = computed(() => {
  const result = ['Alle'];
  for (const r of ROLLS) result.push(rollName(r));
  result.push(`${MISSING} · ${missingCount.value}`);
  return result;
});

// Søgning og filter sendes til serveren. Søgningen venter lidt, så der ikke spørges ved hvert tastetryk.
let timer = null;
async function load() {
  error.value = '';
  // Byg adressen med søgning og filter, fx ?search=ole&roll=4.
  const params = new URLSearchParams();
  if (search.value.trim()) params.set('search', search.value.trim());
  const roll = filter.value.match(/^(\d+)\. rul$/);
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
// Hent listen, når siden åbnes, og igen, når filteret skifter.
// Ved søgning ventes 250 ms efter sidste tastetryk.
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

// Efter en ændring hentes listen igen. Skal dialogen blive åben, fx efter en ny nøglekode, vises den rettede kunde i den.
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
    <PageBanner title="Kunder">
      <template v-if="!loading">
        {{ total }} kunder i alt<template v-if="missingCount"> · {{ missingCount }} mangler oplysninger</template>
      </template>
      <template #actions>
        <button class="solid" type="button" @click="open = { customer: null }">
          <PhPlus :size="18" aria-hidden="true" /> Ny kunde
        </button>
      </template>
    </PageBanner>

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
      @close="open = null"
      @saved="saved"
    />
  </div>
</template>

<style scoped>
/* Søgning og filtre på én linje, når der er plads. */
.tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4) var(--space-5);
  margin: var(--space-8) 0 var(--space-6);
}

.tools > :first-child {
  flex: 0 1 360px;
}

/* Filteret "Mangler oplysninger" er orange, så det er let at finde, når der er kort at gøre færdige. */
.tools :deep(.chip:last-child:not([aria-pressed='true'])) {
  border-color: var(--warn-line);
  background: var(--warn-container);
  color: var(--warn-strong);
}

</style>
