// Det, der mangler i et rul, lagt sammen til bunkens bund. Samme ordlyd overalt (heuristisk evaluering, fund 1):
// "3 kunder mangler arbejdsseddel" og "2 sedler mangler medarbejder og dag". towns er til knapperne "Gå til Flauenskjold".
export function problemSummary(problems) {
  const towns = [];
  let unplaced = 0;
  let unassigned = 0;
  for (const p of problems) {
    // Det mest sandsynlige først: kunder uden seddel. Ellers er det en seddel uden medarbejder og dag.
    if (p.type === 'uden_seddel') {
      towns.push(p);
      unplaced += p.count;
    } else {
      unassigned += 1;
    }
  }
  return { towns, unplaced, unassigned };
}
