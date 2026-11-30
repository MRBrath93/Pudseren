<script setup>
// Organisme: papkortet til at læse (C6 i Figma). Chefen ser kunden uden at kunne komme til at ændre noget.
// Til venstre det, der står på papkortet. Til højre nøglekoden i en blå boks for sig, fordi den er hemmelig.
// Selve visningen af koden (og loggen) styres af CustomerDialog. Her sendes kun "show-code".
import { computed } from 'vue';
import { PhLock } from '@phosphor-icons/vue';
import { START_DAYS, rollName } from '../../lib/rolls.js';
import { monthsText, priceText } from '../../lib/customers.js';
import KeyCodeReveal from '../molecules/KeyCodeReveal.vue';

const props = defineProps({
  customer: { type: Object, required: true },
  code: { type: Object, default: null }, // { keyCode, keyLocation }, når koden er vist
  canShowCode: { type: Boolean, default: false }, // demobrugeren må ikke se koden
});
const emit = defineEmits(['show-code', 'hide-code']);

// Startdagen står med, fordi det er den, chefen har skrevet på papkortet (fx 24 = 4. rul).
const rollText = computed(() => {
  const r = props.customer.roll;
  return r ? `${rollName(r)} · fra d. ${START_DAYS[r]}.` : '–';
});

// Fire små felter øverst i samme rækkefølge som i Figma. Tomme felter vises som "–".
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
      <dl>
        <div>
          <dt>Pudses i</dt>
          <dd>{{ monthsText(customer.months) || 'Ingen måneder valgt' }}</dd>
        </div>
        <div v-if="customer.email">
          <dt>E-mail</dt>
          <dd>{{ customer.email }}</dd>
        </div>
        <div>
          <dt>Note</dt>
          <dd class="note">{{ customer.notes || '–' }}</dd>
        </div>
      </dl>
    </div>

    <!-- Når koden er vist, tager den boksens plads og skjuler sig selv efter 20 sekunder. -->
    <KeyCodeReveal v-if="code" dark compact :key-code="code.keyCode" :key-location="code.keyLocation" @hide="emit('hide-code')" />
    <!-- Uden kode er boksen lys, så den ikke fanger blikket for ingenting. -->
    <section v-else class="key" :class="{ empty: !customer.has_key_code }" aria-labelledby="key-title">
      <PhLock weight="duotone" :size="18" aria-hidden="true" />
      <h3 id="key-title">Nøglekode</h3>
      <template v-if="customer.has_key_code">
        <!-- Fast antal prikker, så kodens længde ikke afsløres. -->
        <p class="dots" aria-label="Skjult">
          <span v-for="n in 6" :key="n"></span>
        </p>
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
  grid-template-columns: 1fr 260px;
  gap: var(--space-6);
  align-items: start;
}

.paper {
  display: grid;
  gap: var(--space-5);
}

dl {
  display: grid;
  gap: var(--space-4);
  margin: 0;
}

.row {
  grid-template-columns: repeat(4, auto);
  justify-content: start;
  column-gap: var(--space-8);
}

dt {
  font-size: var(--text-sm);
  color: var(--ink-2);
}

dd {
  margin: 0;
  font-weight: 500;
}

.note {
  white-space: pre-line;
}

.key {
  display: grid;
  gap: var(--space-2);
  justify-items: start;
  padding: var(--space-5);
  border-radius: var(--radius-lg);
  background: var(--accent-flat);
  background: var(--accent-gradient);
  color: var(--on-accent);
}

.key.empty {
  background: var(--soft);
  color: var(--ink-2);
}

.key.empty .hint {
  color: var(--ink-2);
}

.key h3 {
  margin: 0;
  font-size: var(--text-base);
}

.dots {
  display: flex;
  gap: var(--space-2);
  margin: var(--space-1) 0;
}

.dots span {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--on-accent);
}

.show {
  min-height: 40px;
  padding: 0 var(--space-4);
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--surface);
  color: var(--accent);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.show:hover {
  background: var(--accent-container);
}

.hint {
  margin: 0;
  font-size: var(--text-xs);
  color: var(--on-accent-muted);
}

/* Smal skærm: nøglekoden under papkortet, og de fire felter i to kolonner. */
@media (max-width: 720px) {
  .facts {
    grid-template-columns: 1fr;
  }

  .row {
    grid-template-columns: repeat(2, auto);
  }
}
</style>
