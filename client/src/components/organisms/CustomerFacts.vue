<script setup>
// Organisme: papkortet til at læse (C6 i Figma). Chefen ser kunden uden at kunne komme til at ændre noget.
// Til venstre det, der står på papkortet. Til højre nøglekoden i en blå boks for sig, fordi den er hemmelig.
// Selve visningen af koden (og loggen) styres af CustomerDialog. Her sendes kun "show-code".
import { computed } from 'vue';
import { PhLock } from '@phosphor-icons/vue';
import { rollName, rollSpan } from '../../lib/rolls.js';
import { monthsText, priceText } from '../../lib/customers.js';
import KeyCodeReveal from '../molecules/KeyCodeReveal.vue';

const props = defineProps({
  customer: { type: Object, required: true },
  code: { type: Object, default: null }, // { keyCode, keyLocation }, når koden er vist
  canShowCode: { type: Boolean, default: false }, // demobrugeren må ikke se koden
});
const emit = defineEmits(['show-code', 'hide-code']);

// "4. rul (24.–31.)": rullets dage i den måned, vi er i nu, som chefen kender dem fra papkortet.
const rollText = computed(() => {
  const r = props.customer.roll;
  if (!r) return '–';
  const now = new Date();
  return `${rollName(r)} (${rollSpan(r, now.getFullYear(), now.getMonth() + 1)})`;
});

// Fire felter på én linje i samme rækkefølge som i Figma. Tomme felter vises som "–".
const facts = computed(() => [
  { label: 'Telefon', value: props.customer.phone || '–' },
  { label: 'Udvendig', value: priceText(props.customer.price_outside) },
  { label: 'Indvendig', value: priceText(props.customer.price_inside) },
  { label: 'Rul', value: rollText.value },
]);
</script>

<template>
  <div class="facts">
    <div class="paper">
      <dl class="row">
        <div v-for="f in facts" :key="f.label">
          <dt>{{ f.label }}</dt>
          <dd>{{ f.value }}</dd>
        </div>
      </dl>
      <dl class="paper">
        <div>
          <dt>Pudses i</dt>
          <dd class="months">{{ monthsText(customer.months) || 'Ingen måneder valgt' }}</dd>
        </div>
        <div>
          <dt>Note</dt>
          <dd class="note">{{ customer.notes || '–' }}</dd>
        </div>
      </dl>
    </div>

    <!-- Når koden er vist, tager den boksens plads og skjuler sig selv efter 20 sekunder. -->
    <KeyCodeReveal v-if="code" dark compact :key-code="code.keyCode" :key-location="code.keyLocation" @hide="emit('hide-code')" />
    <section v-else class="key" aria-labelledby="key-title">
      <PhLock weight="duotone" :size="17" aria-hidden="true" />
      <h3 id="key-title">Nøglekode</h3>
      <template v-if="customer.has_key_code">
        <!-- Fast antal prikker og en sløret linje, så hverken koden eller stedet afslører sin længde. -->
        <p class="dots" aria-label="Skjult">●&nbsp;&nbsp;●&nbsp;&nbsp;●&nbsp;&nbsp;●&nbsp;&nbsp;●&nbsp;&nbsp;●</p>
        <p class="hint">Nøglen ligger</p>
        <p class="blurred" aria-hidden="true">Xxxxx xxxxxxx xxx xxxxxxx</p>
        <button v-if="canShowCode" class="show" type="button" @click="emit('show-code')">Vis i 20 sek.</button>
        <p class="hint">Kode og sted er gemt krypteret. Hver visning bliver logget.</p>
      </template>
      <p v-else class="hint">Kunden har ingen nøglekode.</p>
    </section>
  </div>
</template>

<style scoped>
.facts {
  display: grid;
  grid-template-columns: 1fr 240px;
  gap: var(--space-8);
  align-items: start;
}

.paper {
  display: grid;
  gap: 18px;
  margin: 0;
}

.row {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4) var(--space-8);
}

dt {
  margin-bottom: var(--space-1);
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--ink-2);
}

dd {
  margin: 0;
}

.months {
  font-weight: 500;
}

.note {
  white-space: pre-line;
}

/* Den blå boks med nøglekoden (C6 i Figma). */
.key {
  display: grid;
  gap: 10px;
  justify-items: start;
  padding: var(--space-5);
  border-radius: 14px;
  background: var(--accent-flat);
  background: var(--accent-gradient);
  box-shadow: 0 10px 24px -8px rgb(9 75 101 / 0.2);
  color: var(--on-accent);
}

.key h3 {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 600;
}

.key p {
  margin: 0;
}

.dots {
  font-size: 1.375rem;
  font-weight: 700;
  line-height: 1.2;
}

.blurred {
  font-size: var(--text-md);
  font-weight: 500;
  opacity: 0.7;
  filter: blur(2.5px);
  user-select: none;
}

.show {
  min-height: 36px;
  padding: 0 14px;
  border: 0;
  border-radius: 18px;
  background: var(--surface);
  color: var(--accent);
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
}

.show:hover {
  background: var(--accent-container);
}

.hint {
  font-size: var(--text-xs);
  color: var(--on-accent-muted);
}

/* Smal skærm: nøglekoden under papkortet. */
@media (max-width: 720px) {
  .facts {
    grid-template-columns: 1fr;
  }
}
</style>
