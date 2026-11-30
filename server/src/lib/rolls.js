// Hjælpefunktioner til rul. Rullene hedder 1., 2., 3. og 4. rul og kører i den rækkefølge hver måned.
// Måneden deles ligeligt mellem rullene: 1. rul starter den 1., og sidste rul slutter den sidste dag.

// Sidste dag i måneden. Dag 0 i næste måned er sidste dag i denne.
export function lastDayOfMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

// Fra- og til-dag for et rul, når måneden deles ligeligt mellem et antal rul.
// Hvert rul starter ved sin andel af måneden (rundet ned), og slutter dagen før det næste starter.
// November (30 dage) med 4 rul: 1.–7., 8.–15., 16.–22. og 23.–30.
export function rollDays(roll, rollCount, year, month) {
  const days = lastDayOfMonth(year, month);
  const startOf = (n) => 1 + Math.floor(((n - 1) * days) / rollCount);
  const to = roll >= rollCount ? days : startOf(roll + 1) - 1;
  return { from: startOf(roll), to };
}

// Dato som tekst i formatet ÅÅÅÅ-MM-DD, som databasen og browseren bruger.
export function isoDate(year, month, day) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// Dagens dato i Danmark. Serveren kører i UTC, så mellem midnat og kl. 1 (2 om sommeren)
// ville toISOString() ellers give gårsdagens dato.
export function todayInDenmark(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Copenhagen' }).format(now);
}
