<script setup>
// Molekyle: felt med label i kanten (Felt i Figma, Material "outlined"). Bruges til alle felter i appen,
// så de ser ens ud og opfører sig ens: log ind, kundekortet, arbejdssedlerne og "Ikke muligt".
//   type       text, email, tel, number, date eller password
//   multiline  flere linjer (textarea), fx noten på kundekortet
//   muted      grå baggrund, når appen selv har udfyldt feltet, fx postbyen
//   filled     grå flade uden kant, til et lille valgfrit felt, fx noten under "Ikke muligt" (M2b)
//   hideLabel  labelen læses kun af skærmlæsere, og pladsholderen står i feltet i stedet
//   hint/error en linje under feltet. En fejl vises med rødt og bliver læst op.
// Med "label" kan labelen have mere end tekst. "trailing" er en knap inde i feltet.
import { ref } from 'vue';

defineProps({
  id: { type: String, required: true },
  label: { type: String, default: '' },
  type: { type: String, default: 'text' },
  multiline: { type: Boolean, default: false },
  rows: { type: Number, default: 1 },
  required: { type: Boolean, default: false },
  placeholder: { type: String, default: undefined },
  autocomplete: { type: String, default: 'off' },
  inputmode: { type: String, default: undefined },
  maxlength: { type: [Number, String], default: undefined },
  min: { type: [Number, String], default: undefined },
  max: { type: [Number, String], default: undefined },
  pattern: { type: String, default: undefined },
  muted: { type: Boolean, default: false },
  filled: { type: Boolean, default: false },
  hideLabel: { type: Boolean, default: false },
  hint: { type: String, default: '' },
  error: { type: String, default: '' },
});

const model = defineModel({ type: [String, Number], default: '' }); // teksten i feltet (v-model)
const control = ref(null); // selve feltet

// Siden kan sætte markøren i feltet, fx når kodetrinnet vises.
defineExpose({ focus: () => control.value?.focus() });
</script>

<template>
  <div class="text-field">
    <div class="box" :class="{ muted, filled }">
      <label :for="id" :class="{ 'visually-hidden': hideLabel }"><slot name="label">{{ label }}</slot></label>
      <textarea
        v-if="multiline"
        :id="id"
        ref="control"
        v-model="model"
        :rows="rows"
        :required="required"
        :placeholder="placeholder"
        :maxlength="maxlength"
      ></textarea>
      <input
        v-else
        :id="id"
        ref="control"
        v-model="model"
        :type="type"
        :required="required"
        :placeholder="placeholder"
        :autocomplete="autocomplete"
        :inputmode="inputmode"
        :maxlength="maxlength"
        :min="min"
        :max="max"
        :pattern="pattern"
      />
      <slot name="trailing" />
    </div>
    <span v-if="error" class="message error">{{ error }}</span>
    <span v-else-if="hint" class="message">{{ hint }}</span>
  </div>
</template>

<style scoped>
.text-field {
  display: grid;
  gap: var(--space-1);
}

.box {
  position: relative;
  display: flex;
  align-items: center;
  min-height: 56px;
  border: 1px solid var(--outline);
  border-radius: var(--radius-md);
  background: var(--surface);
}

.box:focus-within {
  border-color: var(--accent);
  box-shadow: inset 0 0 0 1px var(--accent);
}

/* Postbyen og andet, appen selv har udfyldt: grå baggrund, men feltet kan stadig rettes. */
.box.muted {
  background: var(--soft);
}

.box.filled {
  min-height: 52px;
  border-color: transparent;
  background: var(--soft);
}

/* Labelen ligger i kanten af feltet, som i Material Design. */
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

.box:focus-within label {
  color: var(--accent);
}

input,
textarea {
  flex: 1;
  min-width: 0;
  padding: var(--space-4);
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  font: inherit;
  color: var(--ink);
}

textarea {
  resize: vertical;
}

input:focus,
textarea:focus {
  outline: none;
}

input:disabled,
textarea:disabled {
  color: var(--ink-2);
}

.message {
  padding: 0 var(--space-4);
  font-size: var(--text-xs);
  color: var(--ink-2);
}

.message.error {
  color: var(--danger);
}
</style>
