<script setup>
// Molekyle: ark, der glider op nedefra på telefonen, over en mørkeblå baggrund.
// Lukkes med "Annuller" eller ved at trykke uden for arket.
// center: overskrift og tekst i midten, med plads til et ikon over (slot "icon"), fx ved nøglekoden.
defineProps({
  title: { type: String, required: true },
  center: { type: Boolean, default: false },
});
const emit = defineEmits(['close']);
</script>

<template>
  <div class="scrim" @click.self="emit('close')">
    <div class="sheet" :class="{ center }" role="dialog" :aria-label="title">
      <span class="handle" aria-hidden="true"></span>
      <slot name="icon" />
      <h2>{{ title }}</h2>
      <slot />
      <button class="btn btn-text" type="button" @click="emit('close')">Annuller</button>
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
  background: rgb(1 51 70 / 0.55);
}

.sheet {
  display: grid;
  gap: 12px;
  width: 100%;
  max-width: 520px;
  padding: 12px 20px calc(20px + env(safe-area-inset-bottom));
  border-radius: 20px 20px 0 0;
  background: var(--bg);
  animation: sheet-in 0.25s ease-out;
}

h2 {
  font-size: 1.375rem;
  font-weight: 600;
  margin: 8px 0 0;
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
