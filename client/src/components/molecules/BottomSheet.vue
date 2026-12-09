<script setup>
// Molekyle: ark, der glider op nedefra på telefonen, over en mørkeblå baggrund.
// Lukkes med "Annuller" eller ved at trykke uden for arket.
// center: overskrift og tekst står i midten med plads til et ikon over, fx ved nøglekoden.
import AppButton from '../atoms/AppButton.vue';

defineProps({
  title: { type: String, required: true },
  center: { type: Boolean, default: false },
});
// close: arket skal lukkes.
const emit = defineEmits(['close']);
</script>

<template>
  <div class="scrim" @click.self="emit('close')">
    <div class="sheet" :class="{ center }" role="dialog" :aria-label="title">
      <span class="handle" aria-hidden="true"></span>
      <slot name="icon" />
      <h2>{{ title }}</h2>
      <slot />
      <AppButton variant="text" @click="emit('close')">Annuller</AppButton>
    </div>
  </div>
</template>

<style scoped>
.scrim {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: var(--scrim);
}

.sheet {
  display: grid;
  gap: var(--space-3);
  width: 100%;
  max-width: 520px;
  padding: var(--space-3) var(--space-5) calc(var(--space-5) + env(safe-area-inset-bottom));
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  background: var(--bg);
  animation: sheet-in 0.25s ease-out;
}

h2 {
  font-size: 1.375rem;
  font-weight: 600;
  margin: var(--space-2) 0 0;
}

.center {
  justify-items: center;
  text-align: center;
}

.center > :deep(.btn-large) {
  width: 100%;
}

.handle {
  justify-self: center;
  width: 40px;
  height: 5px;
  border-radius: 3px;
  background: var(--outline);
}

@keyframes sheet-in {
  from {
    transform: translateY(100%);
  }
}
</style>
