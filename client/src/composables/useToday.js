// Fælles for medarbejderens sider: dagens rute og registrering af besøg.
import { computed, ref } from 'vue';
import { api } from '../api.js';

// Dagens rute for medarbejderen. Variablerne ligger uden for funktionen, så listen og
// kundesiden deler de samme data og ikke skal hente dem hver for sig.
const sheets = ref([]); // dagens sedler med kunderne
const loaded = ref(false); // true, når ruten er hentet
const error = ref('');

// Henter dagens sedler med kunderne i chefens rækkefølge.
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

// Hvor mange kunder der er i dag, og hvor mange der er klaret.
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

// Gemmer besøget og henter ruten igen, så telefonen viser det samme som serveren.
async function register(stop, action, reason = {}) {
  await api.post('/route/visits', {
    assignment_id: stop.sheet.assignment_id,
    customer_id: stop.id,
    action,
    ...reason,
  });
  await load();
}

// Fortryder en registrering, fx efter et fejltryk.
async function undo(stop) {
  await api.delete(`/route/visits/${stop.sheet.assignment_id}/${stop.id}`);
  await load();
}

// Det, siderne kan bruge fra useToday.
export function useToday() {
  return { sheets, loaded, error, stops, total, done, next, load, register, undo };
}

// Hvad der blev registreret, med medarbejderens egne ord.
export const RESULT_TEXT = {
  pudset: 'Pudset',
  delvist: 'Ude pudset · inde mangler',
  ikke_muligt: 'Ikke muligt',
};
