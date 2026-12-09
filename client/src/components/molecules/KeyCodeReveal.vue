<script setup>
// Molekyle: den viste nøglekode og hvor nøglen ligger (M4 i Figma). Tæller ned med en linje og
// skjuler sig selv efter et antal sekunder.
// dark: blå baggrund på medarbejderens telefon. Ellers lys, som i chefens papkort.
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { PhEyeSlash, PhKey } from '@phosphor-icons/vue';

const props = defineProps({
  keyCode: { type: String, default: '' },
  keyLocation: { type: String, default: '' },
  seconds: { type: Number, default: 20 },
  dark: { type: Boolean, default: false },
  compact: { type: Boolean, default: false }, // mindre kode, når boksen står i chefens kundedialog
});
// hide: tiden er gået, og koden skal skjules.
const emit = defineEmits(['hide']);

const left = ref(props.seconds); // sekunder tilbage
let timer = null;

// Tæl ned hvert sekund. Ved 0 skjules koden.
onMounted(() => {
  timer = setInterval(() => {
    left.value -= 1;
    if (left.value <= 0) {
      clearInterval(timer);
      emit('hide');
    }
  }, 1000);
});

// Stop nedtællingen, hvis koden lukkes før tid.
onBeforeUnmount(() => clearInterval(timer));
</script>

<template>
  <section class="reveal" :class="{ dark, compact }" aria-live="polite">
    <div class="top">
      <p class="label"><PhKey weight="duotone" :size="18" aria-hidden="true" /> Nøglekode</p>
      <button class="hide" type="button" @click="emit('hide')">
        <PhEyeSlash weight="duotone" :size="18" aria-hidden="true" /> Skjul
      </button>
    </div>

    <p class="code">{{ keyCode || '–' }}</p>

    <!-- Linjen bliver kortere, så hun kan se, hvor lang tid der er tilbage, uden at læse tallet. -->
    <span class="timer" aria-hidden="true"><span :style="{ width: `${(left / seconds) * 100}%` }"></span></span>
    <p class="hint">Skjules om {{ left }} sek. · Visningen er logget.</p>

    <div v-if="keyLocation" class="where">
      <span class="hint">Nøglen ligger</span>
      <strong>{{ keyLocation }}</strong>
    </div>
  </section>
</template>

<style scoped>
.reveal {
  display: grid;
  gap: var(--space-2);
  padding: var(--space-5);
  border-radius: var(--radius-lg);
  background: var(--accent-container);
  color: var(--ink);
}

.reveal p {
  margin: 0;
}

.dark {
  background: var(--accent-flat);
  background: var(--accent-gradient);
  color: var(--on-accent);
  box-shadow: var(--shadow-accent);
}

.top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-md);
  font-weight: 600;
}

.hide {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 14px;
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--on-accent-glass);
  color: inherit;
  font: inherit;
  font-size: var(--text-md);
  cursor: pointer;
}

.dark .hide {
  background: var(--on-accent-fill);
}

/* Koden står meget stort og tyndt, så den kan læses på afstand ved en dør. */
.code {
  font-size: clamp(4rem, 24vw, 6rem);
  font-weight: 300;
  line-height: 1;
  letter-spacing: 0.06em;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.compact .code {
  font-size: 2.75rem;
}

.timer {
  display: block;
  height: 4px;
  margin-top: var(--space-2);
  border-radius: var(--radius-pill);
  background: var(--edge);
  overflow: hidden;
}

.dark .timer {
  background: var(--on-accent-line);
}

.timer span {
  display: block;
  height: 100%;
  background: currentColor;
  transition: width 1s linear;
}

.hint {
  font-size: var(--text-sm);
  opacity: 0.8;
}

.where {
  display: grid;
  gap: 2px;
  margin-top: var(--space-2);
  padding-top: var(--space-3);
  border-top: 1px solid var(--edge);
}

.dark .where {
  border-color: var(--on-accent-line);
}

.where strong {
  font-size: var(--text-lg);
  font-weight: 500;
}
</style>
