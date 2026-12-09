// Måneder og datoer på dansk til rul-siderne.

// Månedernes navne. MONTHS[0] er januar.
export const MONTHS = ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'];

// Måneden fra adressen (?year=2026&month=11). Står den der ikke, bruges denne måned.
export function periodFrom(query, now = new Date()) {
  const year = Number(query.year) || now.getFullYear();
  const month = Number(query.month) || now.getMonth() + 1;
  return { year, month };
}

// Måneden skrevet ind i en adresse, fx "year=2026&month=11".
export function periodQuery({ year, month }) {
  return `year=${year}&month=${month}`;
}

// 1 → "januar".
export function monthName(month) {
  return MONTHS[month - 1];
}

// Tallene i en dato som tekst: "2026-11-24" → { year: 2026, month: 11, day: 24 }.
// "2026-11" giver også år og måned (day bliver 0).
export function dateParts(iso) {
  return { year: Number(iso.slice(0, 4)), month: Number(iso.slice(5, 7)), day: Number(iso.slice(8, 10)) };
}

// "2026-11-24" og "2026-11-30" → "24.–30. november"
export function dayRange(from, to) {
  const { month, day } = dateParts(from);
  return `${day}.–${dateParts(to).day}. ${monthName(month)}`;
}

// "2026-11-24" → "tirsdag 24. nov."
export function shortDate(iso) {
  if (!iso) return '';
  const date = new Date(`${iso}T12:00:00`);
  return date.toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'short' });
}

// "2026-11-23" → "Mandag 23. november". Sættes sammen selv, fordi da-DK skriver "mandag den 23. november".
const WEEKDAYS = ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'];
export function longDate(iso) {
  const date = new Date(`${iso}T12:00:00Z`);
  return capitalize(`${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()}. ${monthName(date.getUTCMonth() + 1)}`);
}

// En dag set fra i dag: "i dag", "i morgen" eller "24. november". Bruges i "Rullet slutter i morgen".
export function dayWord(iso, today) {
  // Det mest sandsynlige først: en dag længere ude.
  if (iso !== today && iso !== addDays(today, 1)) {
    const { month, day } = dateParts(iso);
    return `${day}. ${monthName(month)}`;
  }
  return iso === today ? 'i dag' : 'i morgen';
}

// Tal og ord i ental eller flertal, fx "1 kunde" eller "3 kunder".
export function count(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

// Mandagen i ugen for en dato, som tekst ÅÅÅÅ-MM-DD.
export function mondayOf(iso) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

// Lægger dage til en dato. Der regnes kl. 12 midt på dagen, så skiftet til sommertid ikke kan flytte datoen.
export function addDays(iso, days) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Ugenummeret, som det står i den danske kalender: uge 1 er ugen med årets første torsdag.
export function weekNumber(iso) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7));
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4, 12));
  firstThursday.setUTCDate(firstThursday.getUTCDate() + 3 - ((firstThursday.getUTCDay() + 6) % 7));
  return 1 + Math.round((d - firstThursday) / (7 * 24 * 3600 * 1000));
}

// Dagens dato som ÅÅÅÅ-MM-DD, som det er på brugerens egen computer eller telefon.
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
