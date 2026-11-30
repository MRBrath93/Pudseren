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
});
const emit = defineEmits(['hide']);

const left = ref(props.seconds);
let timer = null;

onMounted(() => {
  timer = setInterval(() => {
    left.value -= 1;
    if (left.value <= 0) {
      clearInterval(timer);
      emit('hide');
    }
  }, 1000);
});

onBeforeUnmount(() => clearInterval(timer));
</script>

<template>
  <section class="reveal" :class="{ dark }" aria-live="polite">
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
  gap: 8px;
  padding: 20px;
  border-radius: 20px;
  background: var(--accent-container);
  color: var(--ink);
}

.reveal p {
  margin: 0;
}

.dark {
  background: #124b64;
  background: linear-gradient(135deg in oklch, #246582, #013346);
  color: #fff;
  box-shadow: 0 12px 32px rgb(1 51 70 / 0.25);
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
  font-size: 0.9rem;
  font-weight: 600;
}

.hide {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  background: rgb(255 255 255 / 0.5);
  color: inherit;
  font: inherit;
  font-size: 0.9rem;
  cursor: pointer;
}

.dark .hide {
  background: rgb(255 255 255 / 0.15);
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

.timer {
  display: block;
  height: 4px;
  margin-top: 8px;
  border-radius: 999px;
  background: rgb(11 12 15 / 0.1);
  overflow: hidden;
}

.dark .timer {
  background: rgb(255 255 255 / 0.2);
}

.timer span {
  display: block;
  height: 100%;
  background: currentColor;
  transition: width 1s linear;
}

.hint {
  font-size: 0.8rem;
  opacity: 0.8;
}

.where {
  display: grid;
  gap: 2px;
  margin-top: 8px;
  padding-top: 12px;
  border-top: 1px solid rgb(11 12 15 / 0.1);
}

.dark .where {
  border-color: rgb(255 255 255 / 0.2);
}

.where strong {
  font-size: 1.125rem;
  font-weight: 500;
}
</style>
