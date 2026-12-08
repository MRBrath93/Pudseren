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
    for (let i = 0; i < sheet.customers.length; i++) {
      result.push({ ...sheet.customers[i], sheet, stop: i + 1, stops: sheet.customers.length });
    }
  }
  return result;
});

const total = computed(() => stops.value.length);
const done = computed(() => {
  let count = 0;
  for (const s of stops.value) {
    if (s.visit_result) count += 1;
  }
  return count;
});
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

// workLabel ligger i lib/customers.js og bruges både her og hos chefen.
export { workLabel } from '../lib/customers.js';

// Hvad der blev registreret, med medarbejderens egne ord.
export const RESULT_TEXT = {
  pudset: 'Pudset',
  delvist: 'Ude pudset · inde mangler',
  ikke_muligt: 'Ikke muligt',
};
