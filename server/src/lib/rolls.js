// Hjælpefunktioner til rul. Et rul hedder efter den dag i måneden, det starter, fx "rul 24.".
// Rullet varer, til det næste rul starter, eller til måneden slutter.

// Sidste dag i måneden. Dag 0 i næste måned er sidste dag i denne.
export function lastDayOfMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

// Fra- og til-dag for et rul i en måned, ud fra de rul, der er i brug, fx [1, 6, 15, 24].
// Rul 24. i november giver { from: 24, to: 30 }.
export function rollDays(roll, rollsInUse, year, month) {
  const later = rollsInUse.filter((r) => r > roll).sort((a, b) => a - b);
  const to = later.length ? later[0] - 1 : lastDayOfMonth(year, month);
  return { from: roll, to };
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
