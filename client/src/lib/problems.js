// Tekster til det, der mangler i et rul. Samme ordlyd overalt (heuristisk evaluering, fund 1):
// chefens egne ord, og antallet står altid med.
import { count } from './months.js';

export function problemText(problem) {
  if (problem.type === 'uden_seddel') {
    return `${count(problem.count, 'kunde', 'kunder')} i ${problem.town} mangler at blive placeret på en arbejdsseddel`;
  }
  return `${problem.sheet} mangler medarbejder og dag`;
}

// Knappen ved problemet fører til byen, hvor det kan rettes.
export function problemAction(problem) {
  return problem.type === 'uden_seddel' ? `Gå til ${problem.town}` : `Tildel ${problem.sheet}`;
}

// Problemerne lagt sammen til bunkens bund: "3 kunder mangler arbejdsseddel" og
// "2 sedler mangler medarbejder og dag". towns er til knapperne "Gå til Flauenskjold".
export function problemSummary(problems) {
  const towns = problems.filter((p) => p.type === 'uden_seddel');
  return {
    towns,
    unplaced: towns.reduce((sum, p) => sum + p.count, 0),
    unassigned: problems.filter((p) => p.type === 'mangler_tildeling').length,
  };
}
