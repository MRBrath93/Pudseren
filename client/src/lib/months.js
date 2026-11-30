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

// Mandagen i ugen for en dato, som tekst ÅÅÅÅ-MM-DD.
export function mondayOf(iso) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export function addDays(iso, days) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Ugenummer efter ISO 8601, som i den danske kalender: uge 1 er ugen med årets første torsdag.
export function weekNumber(iso) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7));
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4, 12));
  firstThursday.setUTCDate(firstThursday.getUTCDate() + 3 - ((firstThursday.getUTCDay() + 6) % 7));
  return 1 + Math.round((d - firstThursday) / (7 * 24 * 3600 * 1000));
}

// Dagens dato som ÅÅÅÅ-MM-DD i brugerens tidszone.
export function todayIso(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE').format(now);
}

// Sidste dag i måneden som ÅÅÅÅ-MM-DD, fx 2026-11-30. Dag 0 i næste måned er sidste dag i denne.
export function lastDayIso(year, month) {
  const last = new Date(year, month, 0).getDate();
  return `${year}-${String(month).padStart(2, '0')}-${last}`;
}

// "november" → "November"
export function capitalize(text) {
  return text ? text[0].toUpperCase() + text.slice(1) : text;
}
