<script setup>
// Organisme: kundekartoteket som tabel (C8 i Figma). Rul, måneder og priser står ens for alle kunder,
// og kort, der mangler oplysninger, er markeret med hvad der mangler (heuristisk evaluering, fund 30).
import { PhKey } from '@phosphor-icons/vue';
import AppTag from '../atoms/AppTag.vue';
import { missingText, monthsText, priceText } from '../../lib/customers.js';

defineProps({
  customers: { type: Array, required: true },
});
const emit = defineEmits(['open']);

const town = (c) => (c.district ? ` (${c.district})` : '');
</script>

<template>
  <table class="table">
    <thead>
      <tr>
        <th scope="col">Kunde</th>
        <th scope="col">Rul</th>
        <th scope="col">Måneder</th>
        <th scope="col">Ude / inde</th>
        <th scope="col"><span class="visually-hidden">Nøglekode</span></th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="c in customers" :key="c.id">
        <td>
          <button class="name" type="button" @click="emit('open', c)">{{ c.name }}</button>
          <span class="muted addr">{{ c.address }}, {{ c.postal_code }} {{ c.city }}{{ town(c) }}</span>
          <AppTag v-if="c.missing_info" tone="warn" class="flag">{{ missingText(c) }}</AppTag>
        </td>
        <td>{{ c.roll ? `${c.roll}.` : '–' }}</td>
        <td>{{ monthsText(c.months) || '–' }}</td>
        <td class="nowrap">{{ priceText(c.price_outside) }} / {{ priceText(c.price_inside) }}</td>
        <td><PhKey weight="duotone" v-if="c.has_key_code" :size="18" aria-label="Har nøglekode" /></td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
}

th {
  padding: 8px 12px 8px 0;
  border-bottom: 1px solid var(--line);
  color: var(--ink-2);
  font-size: 0.8rem;
  font-weight: 600;
  text-align: left;
}

td {
  padding: 12px 12px 12px 0;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}

.name {
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-weight: 700;
  color: var(--ink);
  text-align: left;
  cursor: pointer;
}

.name:hover {
  color: var(--accent);
  text-decoration: underline;
}

.addr {
  display: block;
}

.flag {
  margin-top: 4px;
}

.nowrap {
  white-space: nowrap;
}

@media (max-width: 700px) {
  th:nth-child(3),
  td:nth-child(3) {
    display: none;
  }
}
</style>
