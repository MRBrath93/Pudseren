<script setup>
// Molekyle: den viste nøglekode og hvor nøglen ligger. Tæller ned og skjuler sig selv efter et antal sekunder.
// dark: blå baggrund på medarbejderens telefon. Ellers lys, som i chefens papkort.
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { PhKey } from '@phosphor-icons/vue';

const props = defineProps({
  keyCode: { type: String, default: '' },
  keyLocation: { type: String, default: '' },
  seconds: { type: Number, default: 20 },
  dark: { type: Boolean, default: false },
});
const emit = defineEmits(['hide']);

const left = ref(props.seconds);
let timer = null;

onMounted(() => {
  timer = setInterval(() => {
    left.value -= 1;
    if (left.value <= 0) emit('hide');
  }, 1000);
});

onBeforeUnmount(() => clearInterval(timer));
</script>

<template>
  <section class="reveal" :class="{ dark }" aria-live="polite">
    <p class="label"><PhKey weight="duotone" :size="16" aria-hidden="true" /> Nøglekode</p>
    <p class="code">{{ keyCode || '–' }}</p>
    <p v-if="keyLocation">Nøglen ligger: {{ keyLocation }}</p>
    <p class="hint">Skjules om {{ left }} sek. · Visningen er logget.</p>
    <button class="btn" type="button" @click="emit('hide')">Skjul</button>
  </section>
</template>

<style scoped>
.reveal {
  display: grid;
  gap: 6px;
  padding: 20px;
  border-radius: var(--radius);
  background: var(--accent-container);
}

.reveal p {
  margin: 0;
}

.dark {
  background: #124b64;
  background: linear-gradient(135deg in oklch, #246582, #013346);
  color: #fff;
}

.label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.875rem;
  font-weight: 600;
  opacity: 0.85;
}

.code {
  font-size: 2.5rem;
  font-weight: 800;
  letter-spacing: 0.15em;
}

.hint {
  margin-bottom: 8px !important;
  font-size: 0.85rem;
  opacity: 0.75;
}

.btn {
  justify-self: start;
}

.dark .btn {
  color: #fff;
  border-color: rgb(255 255 255 / 0.4);
}
</style>
