<script setup>
// Organisme: medarbejderens tre knapper (M2 i Figma), nederst hvor tommelfingeren er.
// "Pudset" er stor og står alene, så den er let at ramme. "Ikke muligt" er rød, så den ikke trykkes ved en fejl.
// Over knapperne kan siden sætte fortryd-beskeden ind.
import { computed } from 'vue';
import { PhCheck } from '@phosphor-icons/vue';
import AppButton from '../atoms/AppButton.vue';

const props = defineProps({
  disabled: { type: Boolean, default: false },
  outside: { type: Boolean, default: true }, // kunden skal have pudset ude
  inside: { type: Boolean, default: false }, // kunden skal have pudset inde
});
// De tre knapper: done er Pudset, not-home er Ikke hjemme, og not-possible er Ikke muligt.
const emit = defineEmits(['done', 'not-home', 'not-possible']);

// ════════ Den midterste knap ════════
// Knappen siger, hvad der faktisk sker for netop denne kunde, så medarbejderen ikke skal regne det ud.
// Serveren gør det samme (se visitOutcome i route.js).
// Skal kunden kun have ude, er der ingen knap: det er ligegyldigt, om nogen er hjemme, så "Pudset" er nok.
const notHome = computed(() => {
  // Det mest sandsynlige først: ude og inde, og der er ingen hjemme til at lukke op.
  if (props.outside && props.inside) return { label: 'Kun pudset ude', hint: 'Ingen hjemme' };
  if (props.inside) return { label: 'Ikke hjemme', hint: 'Intet pudset' };
  return null;
});
</script>

<template>
  <div class="actions">
    <slot />
    <AppButton size="large" class="done" :disabled="disabled" @click="emit('done')">
      <PhCheck weight="bold" :size="22" aria-hidden="true" /> Pudset
    </AppButton>
    <div class="two">
      <AppButton
        v-if="notHome"
        variant="outlined"
        size="large"
        class="not-home"
        :disabled="disabled"
        @click="emit('not-home')"
      >
        <span>{{ notHome.label }}</span>
        <span class="hint">{{ notHome.hint }}</span>
      </AppButton>
      <AppButton variant="outlined" size="large" class="danger" :disabled="disabled" @click="emit('not-possible')">Ikke muligt</AppButton>
    </div>
  </div>
</template>

<style scoped>
.actions {
  position: sticky;
  /* Over fanerne i bunden. Højden sættes i WorkerLayout. */
  bottom: var(--tabs-height, 0px);
  display: grid;
  gap: var(--space-3);
  margin-top: auto;
  padding: var(--space-4) 0 calc(var(--space-2) + env(safe-area-inset-bottom));
  background: linear-gradient(to top, var(--bg) 80%, transparent);
}

/* Fortryd står over knapperne med afstand, så den ikke rammes ved et uheld. */
.actions :deep(.toast) {
  margin-bottom: var(--space-6);
}

.btn {
  border-radius: var(--radius-lg);
  font-weight: 700;
}

.done {
  min-height: 64px;
  font-size: var(--text-xl);
}

.two .btn {
  border-width: 2px;
  border-color: var(--accent);
  font-size: var(--text-base);
}

/* To linjer: hvad knappen hedder, og hvad den betyder for kunden. */
.not-home {
  flex-direction: column;
  gap: 0;
  line-height: 1.2;
}

.hint {
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--ink-2);
}

.two {
  display: grid;
  /* To knapper deler bredden. Er der kun "Ikke muligt", fylder den hele rækken. */
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: var(--space-3);
}

.two .danger {
  color: var(--danger);
  border-color: var(--danger);
}

.danger:hover {
  background: var(--danger-container);
}
</style>
