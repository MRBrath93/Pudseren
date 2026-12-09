<script setup>
// Side: Nøglekoden vist (M4 i Figma). Hele skærmen bruges, så koden kan læses ved døren.
// Siden åbnes kun fra arket "Vis nøglekoden" (M3). Kommer hun hertil uden at have bekræftet,
// fx fra et gammelt link, sendes hun tilbage til kunden. Hver visning logges på serveren.
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ChevronLeft } from '@lucide/vue';
import { PhNote, PhPhone } from '@phosphor-icons/vue';
import { api } from '../api.js';
import { useToday } from '../composables/useToday.js';
import AppButton from '../components/atoms/AppButton.vue';
import KeyCodeReveal from '../components/molecules/KeyCodeReveal.vue';

const route = useRoute();
const router = useRouter();
const today = useToday();

// Kunden, der står i adressen.
const id = Number(route.params.id);
const stop = computed(() => today.stops.value.find((s) => s.id === id) ?? null);
const code = ref(null); // nøglekoden og stedet, hvor nøglen ligger, når den er hentet
const error = ref('');

// Tilbage til kunden. Nøglekoden fjernes fra historikken, så telefonens tilbage-knap ikke viser den igen.
function back() {
  router.replace(`/dagens-rute/kunde/${id}`);
}

// Når siden åbnes: har hun ikke bekræftet, sendes hun tilbage. Ellers hentes koden fra serveren.
onMounted(async () => {
  if (!history.state?.confirmed) return back();
  if (!today.loaded.value) await today.load();
  try {
    code.value = await api.get(`/route/customers/${id}/key-code`);
  } catch (e) {
    error.value = e.message;
  }
});
</script>

<template>
  <article class="code-page">
    <button class="back" type="button" @click="back">
      <ChevronLeft :size="22" aria-hidden="true" />
      <span v-if="stop">Stop {{ stop.stop }} af {{ stop.stops }}</span>
      <span v-else>Tilbage</span>
    </button>

    <template v-if="stop">
      <h1>{{ stop.name }}</h1>
      <p class="muted address">{{ stop.address }}, {{ stop.postal_code }} {{ stop.city }}</p>
    </template>

    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <KeyCodeReveal v-if="code" dark :key-code="code.keyCode" :key-location="code.keyLocation" @hide="back" />

    <ul v-if="stop" class="facts">
      <li v-if="stop.phone">
        <PhPhone weight="duotone" :size="22" aria-hidden="true" />
        <span><span class="muted small">Telefon</span><a :href="`tel:${stop.phone}`">{{ stop.phone }}</a></span>
      </li>
      <li v-if="stop.notes">
        <PhNote weight="duotone" :size="22" aria-hidden="true" />
        <span><span class="muted small">Note</span>{{ stop.notes }}</span>
      </li>
    </ul>

    <AppButton size="large" class="done" @click="back">Tilbage til ruten</AppButton>
  </article>
</template>

<style scoped>
.code-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-height: calc(100dvh - 48px);
  padding-top: var(--space-4);
}

.back {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: var(--space-3);
  justify-self: start;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: var(--ink-2);
  cursor: pointer;
}

h1 {
  font-size: 2.25rem;
  letter-spacing: -0.02em;
}

.address {
  margin: -12px 0 var(--space-2);
}

.facts {
  display: grid;
  margin: var(--space-2) 0 0;
  padding: 0;
  list-style: none;
}

.facts li {
  display: flex;
  gap: var(--space-4);
  padding: var(--space-4) 0;
  border-top: 1px solid var(--line);
  color: var(--ink-2);
}

.facts li:last-child {
  border-bottom: 1px solid var(--line);
}

.facts li > span {
  display: grid;
  color: var(--ink);
}

.facts a {
  color: var(--accent);
  font-size: var(--text-base);
}

.small {
  font-size: var(--text-sm);
}

/* Knappen står nederst, hvor tommelfingeren er. */
.done {
  position: sticky;
  bottom: calc(12px + env(safe-area-inset-bottom));
  margin-top: auto;
  border-radius: var(--radius-lg);
  font-size: var(--text-lg);
}
</style>
