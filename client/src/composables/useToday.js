import { computed, ref } from 'vue';
import { api } from '../api.js';

// Dagens rute for medarbejderen. Variablerne ligger uden for funktionen, så listen og
// kundesiden deler de samme data og ikke skal hente dem hver for sig.
const sheets = ref([]);
const loaded = ref(false);
const error = ref('');

async function load() {
  error.value = '';
  try {
    const data = await api.get('/route/today');
    sheets.value = data.sheets;
  } catch (e) {
    error.value = e.message;
  } finally {
    loaded.value = true;
  }
}

// Alle kunder i dagens rækkefølge: sedlerne i chefens rækkefølge, og kunderne i sedlens.
// Hver kunde får sedlen og sin plads på den med, så siden kan vise "Flauenskjold 1 · stop 2 af 4".
const stops = computed(() => {
  const result = [];
  for (const sheet of sheets.value) {
    sheet.customers.forEach((customer, index) => {
      result.push({ ...customer, sheet, stop: index + 1, stops: sheet.customers.length });
    });
  }
  return result;
});

const total = computed(() => stops.value.length);
const done = computed(() => stops.value.filter((s) => s.visit_result).length);
// Den næste kunde er den første, der ikke er registreret endnu.
const next = computed(() => stops.value.find((s) => !s.visit_result) ?? null);

async function register(stop, action, reason = {}) {
  await api.post('/route/visits', {
    assignment_id: stop.sheet.assignment_id,
    customer_id: stop.id,
    action,
    ...reason,
  });
  await load();
}

async function undo(stop) {
  await api.delete(`/route/visits/${stop.sheet.assignment_id}/${stop.id}`);
  await load();
}

export function useToday() {
  return { sheets, loaded, error, stops, total, done, next, load, register, undo };
}

// Ude, Inde eller Ude + inde: samme tre mærker overalt (heuristisk evaluering, fund 12).
export function workLabel(customer) {
  if (customer.outside && customer.inside) return 'Ude + inde';
  return customer.inside ? 'Inde' : 'Ude';
}

// Hvad der blev registreret, med medarbejderens egne ord.
export const RESULT_TEXT = {
  pudset: 'Pudset',
  delvist: 'Ude pudset · inde mangler',
  ikke_muligt: 'Ikke muligt',
};
