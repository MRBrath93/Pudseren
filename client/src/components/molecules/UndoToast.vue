<script setup>
// Molekyle: besked med "Fortryd" (heuristisk evaluering, fund 14). Står i et antal sekunder og tæller ned.
// floating: svæver nederst på siden (chefen). Ellers står den, hvor den er sat ind (over medarbejderens knapper).
import { onBeforeUnmount, onMounted, ref } from 'vue';

const props = defineProps({
  text: { type: String, required: true },
  seconds: { type: Number, default: 10 },
  floating: { type: Boolean, default: false },
});
const emit = defineEmits(['undo', 'expire']);

const left = ref(props.seconds);
let timer = null;

onMounted(() => {
  timer = setInterval(() => {
    left.value -= 1;
    if (left.value <= 0) {
      clearInterval(timer);
      emit('expire');
    }
  }, 1000);
});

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
  gap: 8px 16px;
  padding: 12px 12px 14px 16px;
  border-radius: 12px;
  background: var(--ink);
  color: #fff;
  font-size: 0.9rem;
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
  padding: 0 8px;
  border: 0;
  background: none;
  color: #9fd3ea;
  font: inherit;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}

.timer {
  grid-column: 1 / -1;
  display: block;
  height: 3px;
  border-radius: 999px;
  background: rgb(255 255 255 / 0.2);
  overflow: hidden;
}

.timer span {
  display: block;
  height: 100%;
  background: #fff;
  transition: width 1s linear;
}

@keyframes toast-in {
  from {
    opacity: 0;
  }
}
</style>
