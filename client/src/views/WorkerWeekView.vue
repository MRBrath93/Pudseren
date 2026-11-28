<script setup>
// Side: Medarbejderens uge. De næste 14 dages sedler, så hun kan se, hvor hun skal hen.
// Kun til at se: chefen bestemmer dagene, og kunderne vises først på dagen.
import { onMounted, ref } from 'vue';
import { api } from '../api.js';
import { count, todayIso } from '../lib/months.js';

const data = ref(null);
const error = ref('');
const today = todayIso();

onMounted(async () => {
  try {
    data.value = await api.get('/route/week');
  } catch (e) {
    error.value = e.message;
  }
});

// "2026-11-26" → "Torsdag 26. november"
function dayText(iso) {
  const text = new Date(`${iso}T12:00:00`).toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'long' });
  return text[0].toUpperCase() + text.slice(1);
}
</script>

<template>
  <h1>Kommende sedler</h1>
  <p class="muted sub">De næste 14 dage. Chefen kan nå at ændre dem.</p>

  <p v-if="error" class="error" role="alert">{{ error }}</p>
  <p v-else-if="data && !data.days.length" class="muted">Ingen godkendte sedler de næste 14 dage.</p>

  <section v-for="day in data?.days ?? []" :key="day.date" class="day" :class="{ today: day.date === today }">
    <h2>{{ day.date === today ? 'I dag' : dayText(day.date) }}</h2>
    <ol>
      <li v-for="(s, i) in day.sheets" :key="s.name">
        <span class="num">{{ i + 1 }}</span>
        <strong>{{ s.name }}</strong>
        <span class="muted">{{ count(s.customers, 'kunde', 'kunder') }}</span>
      </li>
    </ol>
  </section>
</template>

<style scoped>
h1 {
  font-size: 1.75rem;
}

.sub {
  margin: 4px 0 24px;
}

.day {
  margin-bottom: 16px;
  padding: 16px;
  border-radius: var(--radius);
  border: 1px solid var(--line);
}

.day.today {
  border-color: var(--accent);
  background: var(--accent-container);
}

h2 {
  font-size: 1rem;
  margin-bottom: 8px;
}

ol {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  align-items: center;
  gap: 10px;
}

li .muted {
  margin-left: auto;
  font-size: 0.85rem;
}

.num {
  display: inline-grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--accent);
  color: #fff;
  font-size: 0.8rem;
  font-weight: 700;
}
</style>
