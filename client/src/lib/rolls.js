// Hvor et rul er i forhold til i dag. Bruges på siden Rul (C1) til bunkerne og det store tal.
//   faerdig: rullets sidste dag er gået
//   nu:      i dag ligger i rullet
//   naeste:  det første rul, der ikke er startet endnu
//   senere:  alle rul efter det
export function withPhases(rolls, today) {
  let nextFound = false;
  return rolls.map((roll) => {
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
    return { ...roll, phase };
  });
}
