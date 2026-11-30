<script setup>
// Molekyle: én kunde i en liste med navn, adresse, mærker og ⋯-menu.
// selectable: med afkrydsning, så chefen kan markere kunder og samle dem på en seddel.
// "Note" vises, når kunden har en note, så chefen ved, at der er noget at læse.
import { PhKey } from '@phosphor-icons/vue';
import AppTag from '../atoms/AppTag.vue';
import MoreMenu from './MoreMenu.vue';
import { workLabel } from '../../lib/customers.js';

defineProps({
  customer: { type: Object, required: true },
  selectable: { type: Boolean, default: false },
  selected: { type: Boolean, default: false },
  sheetName: { type: String, default: '' }, // vises som mærke, når kunden står på en seddel
  menu: { type: Array, default: null }, // grupperne til ⋯-menuen. null = ingen menu
  showWork: { type: Boolean, default: true }, // vis Ude / Inde / Ude + inde
});
const emit = defineEmits(['toggle']);
</script>

<template>
  <component :is="selectable ? 'label' : 'div'" class="row">
    <input v-if="selectable" type="checkbox" :checked="selected" @change="emit('toggle')" />
    <span class="who">
      <strong>{{ customer.name }}</strong>
      <span class="muted">{{ customer.address }}<template v-if="customer.postal_code">, {{ customer.postal_code }} {{ customer.city }}</template></span>
    </span>
    <span class="tags">
      <AppTag v-if="customer.has_key_code" tone="outline"><template #icon><PhKey weight="duotone" :size="14" aria-hidden="true" /></template>Kode</AppTag>
      <AppTag v-if="customer.notes" tone="outline">Note</AppTag>
      <AppTag v-if="sheetName">{{ sheetName }}</AppTag>
      <AppTag v-else-if="showWork">{{ workLabel(customer) }}</AppTag>
    </span>
    <MoreMenu v-if="menu" :label="`Handlinger for ${customer.name}`" :groups="menu" />
  </component>
</template>

<style scoped>
.row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-height: 56px;
  padding: var(--space-2) 0;
  border-bottom: 1px solid var(--line);
}

.row input {
  width: 20px;
  height: 20px;
  accent-color: var(--accent);
}

.who {
  display: grid;
  flex: 1;
  min-width: 0;
  font-size: var(--text-md);
}

.tags {
  display: flex;
  gap: 6px;
}
</style>
