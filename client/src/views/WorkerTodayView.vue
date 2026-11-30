<script setup>
// Side: Dagens rute (M0, M1 og "ingen sedler" i Figma).
// Før start ser medarbejderen dagens sedler i chefens rækkefølge og en stor "Start ruten"-knap,
// ligesom når hun får sedlerne i hånden. Når hun er i gang, viser listen, hvem der er klaret.
import { computed, onMounted } from 'vue';
import { useToday } from '../composables/useToday.js';
import { capitalize } from '../lib/months.js';
import ProgressBar from '../components/atoms/ProgressBar.vue';
import InstallHint from '../components/molecules/InstallHint.vue';
import RouteSheet from '../components/organisms/RouteSheet.vue';

const today = useToday();
onMounted(today.load);

const started = computed(() => today.done.value > 0);
const finished = computed(() => today.total.value > 0 && today.done.value === today.total.value);
const dateText = capitalize(new Date().toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'long' }));
</script>

<template>
  <p v-if="!today.loaded.value" class="muted">Henter dagens rute …</p>
  <p v-else-if="today.error.value" class="error" role="alert">{{ today.error.value }}</p>

  <!-- Ingen sedler: ellers ligner det, at appen ikke virker. -->
  <section v-else-if="today.total.value === 0" class="empty">
    <h1>Ingen arbejdssedler i dag.</h1>
    <p class="muted">Chefen har ikke givet dig nogen sedler i dag. Spørg ham, hvis du havde ventet nogen.</p>
  </section>

  <template v-else>
    <InstallHint />
    <p class="muted date">{{ dateText }}</p>

    <ProgressBar :value="today.done.value" :max="today.total.value" :height="8" :label="`${today.done.value} af ${today.total.value} kunder er klaret`" />
    <p class="muted small">{{ today.done.value }} af {{ today.total.value }} klaret</p>

    <RouteSheet v-for="(sheet, i) in today.sheets.value" :key="sheet.assignment_id" :sheet="sheet" :number="i + 1" />

    <div class="bottom">
      <p v-if="finished" class="finished">Dagens rute er færdig. Godt arbejde.</p>
      <RouterLink v-else-if="today.next.value" :to="`/dagens-rute/kunde/${today.next.value.id}`" class="btn btn-primary btn-large start">
        {{ started ? 'Fortsæt ruten' : 'Start ruten' }}
      </RouterLink>
    </div>
  </template>
</template>

<style scoped>
h1 {
  font-size: 2rem;
}

.empty {
  padding-top: 48px;
}

.date {
  margin: 0 0 12px;
}

.small {
  font-size: 0.85rem;
  margin: 6px 0 24px;
}

.bottom {
  position: sticky;
  bottom: 0;
  padding: 16px 0 calc(8px + env(safe-area-inset-bottom));
  background: linear-gradient(to top, var(--bg) 70%, transparent);
}

.start {
  width: 100%;
}

.finished {
  margin: 0;
  padding: 16px;
  border-radius: 12px;
  background: #e6f4ea;
  color: #1e6b34;
  font-weight: 600;
  text-align: center;
}
</style>
