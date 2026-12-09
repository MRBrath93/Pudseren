<script setup>
// Molekyle: valgliste med label i kanten. Samme udseende som TextField, så felterne står ens side om side,
// fx Dag og Medarbejder på en arbejdsseddel. Valgmulighederne sættes ind af den side, der bruger feltet.
// Med "label" kan labelen have mere end tekst, fx "· foreslået".
defineProps({
  id: { type: String, required: true },
  label: { type: String, default: '' },
  required: { type: Boolean, default: false },
});

// Det valgte. Siden får besked, når valget skifter (v-model).
const model = defineModel({ type: [String, Number], default: '' });
</script>

<template>
  <div class="select-field">
    <label :for="id"><slot name="label">{{ label }}</slot></label>
    <select :id="id" v-model="model" :required="required">
      <slot />
    </select>
  </div>
</template>

<style scoped>
.select-field {
  position: relative;
  display: flex;
  align-items: center;
  min-height: 56px;
  border: 1px solid var(--outline);
  border-radius: var(--radius-md);
  background: var(--surface);
}

.select-field:focus-within {
  border-color: var(--accent);
  box-shadow: inset 0 0 0 1px var(--accent);
}

label {
  position: absolute;
  top: -9px;
  left: 12px;
  z-index: 1;
  padding: 0 var(--space-1);
  background: var(--surface);
  font-size: var(--text-xs);
  font-weight: 500;
  color: var(--ink-2);
}

.select-field:focus-within label {
  color: var(--accent);
}

select {
  flex: 1;
  min-width: 0;
  min-height: 54px;
  padding: 0 var(--space-4);
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  font: inherit;
  color: var(--ink);
}

select:focus {
  outline: none;
}
</style>
