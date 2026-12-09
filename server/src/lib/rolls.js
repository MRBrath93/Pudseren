// Hjælpefunktioner til rul. Chefen kører 1., 2., 3. og 4. rul hver måned. På papkortet skriver han
// rullets startdag i de måneder, kunden skal pudses: 1, 6, 15 eller 24. Rullene starter altid de dage,
// uanset måneden, og hvert rul varer, til det næste starter. Det sidste slutter med måneden.
export const START_DAYS = { 1: 1, 2: 6, 3: 15, 4: 24 };

// Sidste dag i måneden. Dag 0 i næste måned er sidste dag i denne.
export function lastDayOfMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

// Fra- og til-dag for et rul i en måned. 3. rul i november giver { from: 15, to: 23 }.
export function rollDays(roll, year, month) {
  const from = START_DAYS[roll];
  const next = START_DAYS[roll + 1];
  return { from, to: next ? next - 1 : lastDayOfMonth(year, month) };
}

// Dato som tekst i formatet ÅÅÅÅ-MM-DD, som databasen og browseren bruger.
export function isoDate(year, month, day) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// År og måned fra en dato eller måned som tekst: "2026-11-24" og "2026-11" giver { year: 2026, month: 11 }.
export function monthOf(iso) {
  return { year: Number(iso.slice(0, 4)), month: Number(iso.slice(5, 7)) };
}

// De måneder, et tidsrum rører, fx ["2026-11", "2026-12"] for en uge hen over et månedsskifte.
// Tidsrummet er højst et par uger, så der er altid én eller to måneder.
export function monthsBetween(from, to) {
  const first = from.slice(0, 7);
  const last = to.slice(0, 7);
  return first === last ? [first] : [first, last];
}

// Dagens dato i Danmark. Serverens ur går efter UTC, som er en time efter dansk tid (to om sommeren).
// Uden tidszonen ville datoen mellem midnat og kl. 1 være gårsdagens.
export function todayInDenmark(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Copenhagen' }).format(now);
}
