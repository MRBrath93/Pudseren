// Måneder og datoer på dansk til rul-siderne.

export const MONTHS = ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'];

// Måneden fra adressen (?year=2026&month=11). Står den der ikke, bruges denne måned.
export function periodFrom(query, now = new Date()) {
  const year = Number(query.year) || now.getFullYear();
  const month = Number(query.month) || now.getMonth() + 1;
  return { year, month };
}

export function periodQuery({ year, month }) {
  return `year=${year}&month=${month}`;
}

export function monthName(month) {
  return MONTHS[month - 1];
}

// "2026-11-24" og "2026-11-30" → "24.–30. november"
export function dayRange(from, to) {
  const [, month, fromDay] = from.split('-').map(Number);
  const toDay = Number(to.split('-')[2]);
  return `${fromDay}.–${toDay}. ${monthName(month)}`;
}

// "2026-11-24" → "tirsdag 24. nov."
export function shortDate(iso) {
  if (!iso) return '';
  const date = new Date(`${iso}T12:00:00`);
  return date.toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'short' });
}

// "1 kunde" / "3 kunder"
export function count(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}
