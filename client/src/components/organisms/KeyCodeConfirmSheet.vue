<script setup>
// Organisme: arket før nøglekoden vises (M3 i mockup v2). Fortæller, at visningen logges.
// Appen tjekker ikke ansigt eller fingeraftryk, så teksten lover det heller ikke.
import { PhLock } from '@phosphor-icons/vue';
import BottomSheet from '../molecules/BottomSheet.vue';

defineProps({
  name: { type: String, required: true }, // kundens navn
});
const emit = defineEmits(['confirm', 'close']);
</script>

<template>
  <BottomSheet center :title="`Vis nøglekoden til ${name}?`" @close="emit('close')">
    <template #icon>
      <span class="lock" aria-hidden="true"><PhLock weight="duotone" :size="28" /></span>
    </template>
    <p class="muted">Koden vises i 20 sekunder. Visningen bliver logget, så chefen kan se, hvem der har set den og hvornår.</p>
    <button class="btn btn-primary btn-large" type="button" @click="emit('confirm')">Vis nøglekode</button>
  </BottomSheet>
</template>

<style scoped>
.lock {
  display: grid;
  place-items: center;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: #124b64;
  background: linear-gradient(135deg in oklch, #246582, #013346);
  color: #fff;
}
</style>
