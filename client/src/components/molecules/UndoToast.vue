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
    <button type="button" @click="emit('undo')">Fortryd ({{ left }})</button>
  </div>
</template>

<style scoped>
.toast {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 12px 12px 12px 16px;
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
  min-height: 40px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  background: rgb(255 255 255 / 0.15);
  color: #fff;
  font: inherit;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}

@keyframes toast-in {
  from {
    opacity: 0;
  }
}
</style>
