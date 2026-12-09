<script setup>
// Organisme: arket "Ikke muligt" (M2b i mockup v2). Medarbejderen vælger en grund, så chefen ved hvorfor
// uden at hun skal ringe. Ved "Andet" skal hun skrive, hvad der skete. Ellers er noten valgfri.
import { ref } from 'vue';
import AppButton from '../atoms/AppButton.vue';
import BottomSheet from '../molecules/BottomSheet.vue';
import TextField from '../molecules/TextField.vue';

defineProps({
  name: { type: String, required: true }, // kundens navn til overskriften
  busy: { type: Boolean, default: false },
});
// submit: send grunden. close: hun fortryder.
const emit = defineEmits(['submit', 'close']);

// De grunde, hun kan vælge imellem.
const REASONS = [
  { value: 'ingen_adgang', title: 'Ingen adgang', text: 'Fx låst port eller bil foran indkørslen' },
  { value: 'andet', title: 'Andet', text: '' },
];
const reason = ref('ingen_adgang'); // den valgte grund. "Ingen adgang" er valgt fra start
const reasonText = ref(''); // noten til chefen

// Sender grunden og noten, hvis der er skrevet en: { reason, reason_text }.
function submit() {
  const text = reasonText.value.trim();
  emit('submit', { reason: reason.value, ...(text ? { reason_text: text } : {}) });
}
</script>

<template>
  <BottomSheet :title="`Hvorfor kunne ${name} ikke tages?`" @close="emit('close')">
    <form class="reasons" @submit.prevent="submit">
      <p class="muted small">Chefen får besked, så kunden kan placeres på en ny seddel.</p>
      <label v-for="r in REASONS" :key="r.value" class="choice" :class="{ chosen: reason === r.value }">
        <input v-model="reason" type="radio" name="reason" :value="r.value" />
        <span>
          <strong>{{ r.title }}</strong>
          <span v-if="r.text" class="muted small">{{ r.text }}</span>
        </span>
      </label>
      <TextField
        id="reason-text"
        v-model="reasonText"
        label="Note til chefen"
        hide-label
        filled
        maxlength="300"
        :required="reason === 'andet'"
        :placeholder="reason === 'andet' ? 'Skriv kort, hvad der skete' : 'Note til chefen (valgfri)'"
      />
      <AppButton variant="outlined" size="large" type="submit" class="danger" :disabled="busy">Registrér som ikke muligt</AppButton>
    </form>
  </BottomSheet>
</template>

<style scoped>
.small {
  font-size: var(--text-md);
}

.reasons {
  display: grid;
  gap: var(--space-3);
}

.reasons p {
  margin: 0;
}

.choice {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 60px;
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--outline);
  border-radius: 14px;
  cursor: pointer;
}

.choice > span {
  display: grid;
}

.choice.chosen {
  border-color: var(--accent);
  background: var(--accent-container);
}

.choice input {
  width: 22px;
  height: 22px;
  accent-color: var(--accent);
}

/* Rød, fordi "ikke muligt" betyder, at kunden skal flyttes til en ny seddel. */
.danger {
  border: 0;
  border-radius: var(--radius);
  background: var(--danger);
  color: var(--on-accent);
}

.danger:hover {
  background: var(--danger-dark);
}
</style>
