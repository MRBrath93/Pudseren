// Rullene: chefen kører 1., 2., 3. og 4. rul hver måned. De starter altid den 1., 6., 15. og 24.,
// og det er de tal, han skriver på papkortet. Serveren sender datoerne med (from og to).
// De fire rul og den dag i måneden, hvert rul starter.
export const ROLLS = [1, 2, 3, 4];
export const START_DAYS = { 1: 1, 2: 6, 3: 15, 4: 24 };

// 4 → "4. rul"
export function rollName(roll) {
  return `${roll}. rul`;
}

// Rullets dage i en måned, fx "24.–31." for 4. rul i december. Et rul slutter dagen før det næste
// starter. 4. rul slutter den sidste dag i måneden, så det er det eneste, der skifter længde.
export function rollSpan(roll, year, month) {
  const last = roll === 4 ? new Date(year, month, 0).getDate() : START_DAYS[roll + 1] - 1;
  return `${START_DAYS[roll]}.–${last}.`;
}

// Hvor et rul er i forhold til i dag. Bruges på siden Rul (C1) til bunkerne og det store tal.
//   faerdig: rullets sidste dag er gået
//   nu:      i dag ligger i rullet
//   naeste:  det første rul, der ikke er startet endnu
//   senere:  alle rul efter det
// Rullene kommer i nummerorden fra serveren, og de kører i den rækkefølge.
export function withPhases(rolls, today) {
  let nextFound = false;
  const result = [];
  for (const roll of rolls) {
    let phase;
    // Det mest sandsynlige først: rul, der ikke er startet endnu.
    if (roll.from > today) {
      phase = nextFound ? 'senere' : 'naeste';
      nextFound = true;
    } else if (roll.to < today) {
      phase = 'faerdig';
    } else {
      phase = 'nu';
    }
    result.push({ ...roll, phase });
  }
  return result;
}
