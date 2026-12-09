<script setup>
// Molekyle: besked med "Fortryd" (heuristisk evaluering, fund 14). Står i et antal sekunder og tæller ned.
// floating: svæver nederst på siden (chefen). Ellers står den, hvor den er sat ind (over medarbejderens knapper).
import { onBeforeUnmount, onMounted, ref } from 'vue';

const props = defineProps({
  text: { type: String, required: true },
  seconds: { type: Number, default: 10 },
  floating: { type: Boolean, default: false },
});
// undo: der er trykket "Fortryd". expire: tiden er gået, og beskeden forsvinder.
const emit = defineEmits(['undo', 'expire']);

const left = ref(props.seconds); // sekunder tilbage
let timer = null;

// Tæl ned hvert sekund. Ved 0 forsvinder beskeden.
onMounted(() => {
  timer = setInterval(() => {
    left.value -= 1;
    if (left.value <= 0) {
      clearInterval(timer);
      emit('expire');
    }
  }, 1000);
});

// Stop nedtællingen, hvis beskeden forsvinder før tid.
onBeforeUnmount(() => clearInterval(timer));
</script>

<template>
  <div class="toast" :class="{ floating }" role="status">
    <span>{{ text }}</span>
    <button type="button" @click="emit('undo')">Fortryd<span class="visually-hidden"> ({{ left }} sek.)</span></button>
    <!-- Linjen viser, hvor længe der er tid til at fortryde (M5 i Figma). -->
    <span class="timer" aria-hidden="true"><span :style="{ width: `${(left / seconds) * 100}%` }"></span></span>
  </div>
</template>

<style scoped>
.toast {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: var(--space-2) var(--space-4);
  padding: var(--space-3) var(--space-3) 14px var(--space-4);
  border-radius: var(--radius-md);
  background: var(--ink);
  color: var(--on-accent);
  font-size: var(--text-md);
  animation: toast-in 0.2s ease-out;
}

.floating {
  position: fixed;
  left: 50%;
  bottom: 24px;
  z-index: 25;
  transform: translateX(-50%);
}

button {
  min-height: 44px;
  padding: 0 var(--space-2);
  border: 0;
  background: none;
  color: var(--accent-bright);
  font: inherit;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}

.timer {
  grid-column: 1 / -1;
  display: block;
  height: 3px;
  border-radius: var(--radius-pill);
  background: var(--on-accent-line);
  overflow: hidden;
}

.timer span {
  display: block;
  height: 100%;
  background: var(--surface);
  transition: width 1s linear;
}

@keyframes toast-in {
  from {
    opacity: 0;
  }
}
</style>
