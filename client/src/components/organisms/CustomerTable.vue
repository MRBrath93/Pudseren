<script setup>
// Organisme: kundekartoteket som tabel (C8 i Figma). Rul, måneder og priser står ens for alle kunder,
// og kort, der mangler oplysninger, siger i orange, hvad der mangler (heuristisk evaluering, fund 30).
// Hele rækken kan klikkes. Navnet er også en knap, så tabellen kan bruges med tastaturet.
import { PhKey } from '@phosphor-icons/vue';
import { missingText, monthsText, priceText } from '../../lib/customers.js';

defineProps({
  customers: { type: Array, required: true },
});
// open: chefen har klikket på en kunde, som skal åbnes.
const emit = defineEmits(['open']);

// Adressen på én linje, fx "Skolevej 4, Flauenskjold · 9330 Dronninglund".
const place = (c) => `${c.address}${c.district ? `, ${c.district}` : ''} · ${c.postal_code} ${c.city}`;
</script>

<template>
  <table class="table">
    <thead>
      <tr>
        <th scope="col">Navn og adresse</th>
        <th scope="col">Rul</th>
        <th scope="col">Måneder</th>
        <th scope="col">Udv. / indv.</th>
        <th scope="col">Nøgle</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="c in customers" :key="c.id" @click="emit('open', c)">
        <td>
          <button class="name" type="button" @click.stop="emit('open', c)">{{ c.name }}</button>
          <span class="muted addr">{{ place(c) }}</span>
        </td>
        <td>{{ c.roll ? `${c.roll}.` : '–' }}</td>
        <td>
          <span v-if="c.missing_info" class="missing">{{ missingText(c) }}</span>
          <template v-else>{{ monthsText(c.months) }}</template>
        </td>
        <td class="nowrap">{{ priceText(c.price_outside) }} / {{ priceText(c.price_inside) }}</td>
        <td><PhKey v-if="c.has_key_code" weight="duotone" :size="18" aria-label="Har nøglekode" /></td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.95rem;
}

th {
  padding: var(--space-3) var(--space-3) var(--space-3) var(--space-3);
  border-bottom: 1px solid var(--line);
  color: var(--ink-2);
  font-size: var(--text-sm);
  font-weight: 500;
  text-align: left;
}

td {
  padding: var(--space-3);
  border-bottom: 1px solid var(--line);
  vertical-align: middle;
}

tbody tr {
  cursor: pointer;
}

tbody tr:hover {
  background: var(--soft);
}

.name {
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-weight: 600;
  color: var(--ink);
  text-align: left;
  cursor: pointer;
}

.addr {
  display: block;
  font-size: var(--text-sm);
}

.missing {
  color: var(--warn);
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
