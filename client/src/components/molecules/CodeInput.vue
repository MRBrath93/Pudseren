<script setup>
// Molekyle: seks felter til to-faktorkoden (C0b i mockup v2), ét ciffer i hvert.
// Feltet hopper selv videre, når der skrives, og tilbage ved slet. En kode, der sættes ind fra
// udklipsholderen eller udfyldes af telefonen (autocomplete="one-time-code"), fordeles på alle seks.
// v-model er hele koden som tekst, fx "482913".
import { ref } from 'vue';

const props = defineProps({
  length: { type: Number, default: 6 },
  label: { type: String, default: 'Kode' },
});
const model = defineModel({ type: String, default: '' }); // hele koden, fx "482913"
const inputs = ref([]); // de seks felter

// Siden kan sætte markøren i det første felt, fx når kodetrinnet vises.
defineExpose({ focus: () => inputs.value[0]?.focus() });

// Skriver cifrene ind i felterne fra det felt, man står i. Bogstaver og mellemrum springes over.
function setDigits(start, text) {
  const digits = model.value.padEnd(props.length, ' ').split('');
  const clean = text.replace(/\D/g, '');
  for (let i = 0; i < clean.length && start + i < props.length; i++) digits[start + i] = clean[i];
  model.value = digits.join('').trimEnd().replace(/ /g, '');
  // Markøren flytter til det næste tomme felt, eller det sidste.
  inputs.value[Math.min(start + clean.length, props.length - 1)]?.focus();
}

// Et ciffer skrevet i et felt.
function onInput(index, event) {
  setDigits(index, event.target.value);
  event.target.value = model.value[index] ?? '';
}

// Sletter man i et tomt felt, slettes cifferet i feltet før, og markøren flytter tilbage.
function onKeydown(index, event) {
  // Det mest sandsynlige først: et almindeligt ciffer, som onInput tager sig af.
  if (event.key !== 'Backspace' || model.value[index]) return;
  if (index > 0) {
    model.value = model.value.slice(0, index - 1);
    inputs.value[index - 1]?.focus();
    event.preventDefault();
  }
}

// Indsæt hele koden på én gang, fx kopieret fra appen.
function onPaste(index, event) {
  event.preventDefault();
  setDigits(index, event.clipboardData.getData('text'));
}
</script>

<template>
  <div class="code" role="group" :aria-label="label">
    <input
      v-for="i in length"
      :key="i"
      :ref="(el) => (inputs[i - 1] = el)"
      :value="model[i - 1] ?? ''"
      :aria-label="`${label}, ciffer ${i} af ${length}`"
      :autocomplete="i === 1 ? 'one-time-code' : 'off'"
      inputmode="numeric"
      pattern="[0-9]*"
      maxlength="6"
      @input="onInput(i - 1, $event)"
      @keydown="onKeydown(i - 1, $event)"
      @paste="onPaste(i - 1, $event)"
      @focus="$event.target.select()"
    />
  </div>
</template>

<style scoped>
.code {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 10px;
}

input {
  width: 100%;
  aspect-ratio: 0.85;
  max-height: 68px;
  border: 1px solid var(--outline);
  border-radius: 10px;
  background: var(--surface);
  font: inherit;
  font-size: var(--text-2xl);
  text-align: center;
  color: var(--ink);
}

input:focus {
  outline: none;
  border-color: var(--accent);
  box-shadow: inset 0 0 0 1px var(--accent);
}
</style>
