<script setup>
// Organisme: arket før nøglekoden vises (M3 i mockup v2). Fortæller, at visningen logges.
// Appen tjekker ikke ansigt eller fingeraftryk, så teksten lover det heller ikke.
import { PhLock } from '@phosphor-icons/vue';
import AppButton from '../atoms/AppButton.vue';
import BottomSheet from '../molecules/BottomSheet.vue';

defineProps({
  name: { type: String, required: true }, // kundens navn
});
// confirm: hun vil se koden. close: hun fortryder.
const emit = defineEmits(['confirm', 'close']);
</script>

<template>
  <BottomSheet center :title="`Vis nøglekoden til ${name}?`" @close="emit('close')">
    <template #icon>
      <span class="lock" aria-hidden="true"><PhLock weight="duotone" :size="28" /></span>
    </template>
    <p class="muted">Koden vises i 20 sekunder. Visningen bliver logget, så chefen kan se, hvem der har set den og hvornår.</p>
    <AppButton size="large" @click="emit('confirm')">Vis nøglekode</AppButton>
  </BottomSheet>
</template>

<style scoped>
.lock {
  display: grid;
  place-items: center;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: var(--accent-flat);
  background: var(--accent-gradient);
  color: var(--on-accent);
}
</style>
