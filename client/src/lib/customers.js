// Tekster til kunder, så kundelisten og papkortet viser det samme på samme måde.
import { MONTHS } from './months.js';

// [3, 6, 11] → "Mar · Jun · Nov". Alle tolv → "Hver måned".
export function monthsText(months) {
  if (!months?.length) return '';
  if (months.length === 12) return 'Hver måned';
  const names = [];
  for (const m of months) {
    const name = MONTHS[m - 1];
    names.push(name[0].toUpperCase() + name.slice(1, 3));
  }
  return names.join(' · ');
}

// Altid "350 kr." eller "–", så priserne står ens (heuristisk evaluering, fund 41).
export function priceText(price) {
  return price === null || price === undefined ? '–' : `${price} kr.`;
}

// Hvad der mangler på kortet, fx "Mangler rul og måneder".
export function missingText(customer) {
  const parts = [];
  if (!customer.roll) parts.push('rul');
  if (!customer.months?.length) parts.push('måneder');
  if (customer.price_outside === null && customer.price_inside === null) parts.push('pris');
  if (!parts.length) return '';
  const last = parts.pop();
  return `Mangler ${parts.length ? `${parts.join(', ')} og ${last}` : last}`;
}

// Ude, Inde eller Ude + inde: samme tre mærker overalt (heuristisk evaluering, fund 12).
// outside/inside er true, når kunden har en pris for det.
export function workLabel(customer) {
  if (customer.outside && customer.inside) return 'Ude + inde';
  return customer.inside ? 'Inde' : 'Ude';
}

// Telefonnummeret står altid som "10 11 22 33", uanset hvordan det er tastet (brugertest, chefen).
// Kun danske numre på 8 cifre (evt. med +45 foran) bliver lavet om. Alt andet gemmes, som det er skrevet.
export function phoneText(phone) {
  const digits = (phone ?? '').replace(/\D/g, '').replace(/^45(?=\d{8}$)/, '');
  if (digits.length !== 8) return (phone ?? '').trim();
  return digits.match(/\d{2}/g).join(' ');
}
