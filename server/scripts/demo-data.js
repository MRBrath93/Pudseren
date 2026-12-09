// Demodata til censor og eksaminator (npm run db:demodata).
//
//   npm run db:demodata                       fra i dag til og med 10. januar 2027
//   npm run db:demodata -- --til 2027-01-10   en anden slutdato
//
// Scriptet fjerner testkunderne (@eksempel.dk), deres sedler og de rul, der derefter står tomme,
// og lægger de samme 80 testkunder ind igen. Rigtige kunder og brugere røres ikke.
//
// Bagefter ser det sådan ud:
// - Hver hverdag i perioden har hver medarbejder én godkendt arbejdsseddel. Weekender og helligdage er fri.
// - En seddel ligger i det rul, dagen hører til, fx 3. rul den 15.–23. Alle rul, der starter inden
//   periodens slutning, er godkendt, så medarbejderne kan se sedlerne.
// - Rul, der starter efter perioden, fx 3. og 4. rul i januar, er ikke godkendt. Sedlerne mangler
//   medarbejder og dag, og kunderne i Flauenskjold er nye fra januar og står ikke på en seddel.
//   Så har chefen noget at ordne, før rullet kan godkendes.
//
// En seddel kan kun køres én gang i et rul, og der skal bruges én seddel pr. medarbejder pr. dag.
// Med 80 kunder bliver sedlerne derfor små, typisk to kunder på hver.
import { fileURLToPath } from 'node:url';
import { createPool } from '../src/db.js';
import { createEncryption } from '../src/lib/encryption.js';
import { isoDate, rollDays, todayInDenmark } from '../src/lib/rolls.js';
import { buildTestCustomers, insertCustomers, routeOrder } from './test-customers.js';

const DEFAULT_END = '2027-01-10';

// Byen uden arbejdsseddel. Kunderne er nye og pudses ikke i de måneder, hvor deres rul er godkendt.
const NEW_TOWN = 'Flauenskjold';

// Helligdage i perioden (måned-dag), hvor der ikke pudses.
const HOLIDAYS = ['12-25', '12-26', '01-01'];

function isWorkday(iso) {
  const weekday = new Date(`${iso}T12:00:00Z`).getUTCDay();
  return weekday !== 0 && weekday !== 6 && !HOLIDAYS.includes(iso.slice(5));
}

// Månederne fra start til slut, fx december 2026 og januar 2027.
function monthsFromTo(start, end) {
  const result = [];
  let year = Number(start.slice(0, 4));
  let month = Number(start.slice(5, 7));
  const last = Number(end.slice(0, 4)) * 12 + Number(end.slice(5, 7));
  while (year * 12 + month <= last) {
    result.push({ year, month });
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return result;
}

// De rul, der godkendes: alle rul i perioden, der starter senest på slutdatoen.
// slots er hverdagene i rullet gange medarbejderne, med dagene i perioden først,
// så de dage altid får en seddel. needed er det antal sedler, perioden kræver.
export function planRuns(start, end, workers) {
  const runs = [];
  for (const { year, month } of monthsFromTo(start, end)) {
    for (const roll of [1, 2, 3, 4]) {
      const { from, to } = rollDays(roll, year, month);
      if (isoDate(year, month, from) > end) continue;
      const days = [];
      for (let d = from; d <= to; d++) {
        const iso = isoDate(year, month, d);
        if (isWorkday(iso)) days.push(iso);
      }
      const inside = days.filter((d) => d >= start && d <= end);
      const after = days.filter((d) => d > end);
      const before = days.filter((d) => d < start);
      const slots = [];
      for (const date of [...inside, ...after, ...before]) {
        for (const worker of workers) slots.push({ date, worker });
      }
      runs.push({ roll, year, month, slots, needed: inside.length * workers.length });
    }
  }
  return runs;
}

// Byerne i hvert rul deles i det antal sedler, rullet skal bruge. Hver seddel får mindst én kunde,
// der pudses i alle de måneder, rullet er godkendt, så ingen seddel står tom på en dag.
export function buildSheets(customers, runs) {
  const sheets = [];
  for (const roll of [1, 2, 3, 4]) {
    const rollRuns = runs.filter((r) => r.roll === roll);
    if (rollRuns.length === 0) continue;
    const months = rollRuns.map((r) => r.month);
    const alwaysDue = (c) => months.every((m) => c.months.includes(m));
    const wanted = Math.max(1, ...rollRuns.map((r) => r.needed));

    const towns = new Map();
    for (const c of customers) {
      if (c.roll !== roll || c.district === NEW_TOWN) continue;
      const town = c.district ?? c.city;
      if (!towns.has(town)) towns.set(town, []);
      towns.get(town).push(c);
    }
    const total = [...towns.values()].reduce((n, list) => n + list.filter(alwaysDue).length, 0);
    if (total < wanted) {
      throw new Error(`${roll}. rul skal bruge ${wanted} sedler, men har kun ${total} kunder, der pudses hver gang.`);
    }

    // Sedlerne fordeles på byerne efter, hvor mange kunder de har.
    let left = wanted;
    const townList = [...towns.entries()];
    townList.forEach(([town, list], i) => {
      const due = list.filter(alwaysDue).sort(routeOrder);
      const rest = list.filter((c) => !alwaysDue(c)).sort(routeOrder);
      const count = i === townList.length - 1 ? left : Math.max(1, Math.round((wanted * due.length) / total));
      if (count < 1 || count > due.length) throw new Error(`${town} kan ikke deles i ${count} sedler.`);
      left -= count;
      const groups = Array.from({ length: count }, () => []);
      [...due, ...rest].forEach((c, n) => groups[n % count].push(c));
      groups.forEach((group, n) => sheets.push({ roll, town, number: n + 1, customers: group.sort(routeOrder) }));
    });
  }
  return sheets;
}

export async function addDemoData(pool, encryption, { start, end }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: workers } = await client.query("SELECT id FROM users WHERE role = 'medarbejder' ORDER BY id");
    if (workers.length === 0) throw new Error('Der er ingen medarbejdere. Opret dem først med npm run user:create.');
    const { rows: chefs } = await client.query("SELECT id FROM users WHERE role = 'chef' ORDER BY id LIMIT 1");

    // Ryd op: testkunderne, deres sedler og de rul, der står tomme bagefter.
    await client.query("DELETE FROM customers WHERE email LIKE '%@eksempel.dk'");
    await client.query('DELETE FROM work_sheets ws WHERE NOT EXISTS (SELECT 1 FROM work_sheet_customers w WHERE w.sheet_id = ws.id)');
    await client.query('DELETE FROM roll_runs r WHERE NOT EXISTS (SELECT 1 FROM sheet_assignments a WHERE a.run_id = r.id)');

    const runs = planRuns(start, end, workers.map((w) => w.id));
    const customers = buildTestCustomers();
    for (const c of customers) {
      if (c.district !== NEW_TOWN) continue;
      const approved = new Set(runs.filter((r) => r.roll === c.roll).map((r) => r.month));
      c.months = c.months.filter((m) => !approved.has(m));
    }
    await insertCustomers(client, customers, encryption);

    const sheets = buildSheets(customers, runs);
    for (const sheet of sheets) {
      const { rows: last } = await client.query(
        'SELECT COALESCE(MAX(number), 0) AS n FROM work_sheets WHERE roll = $1 AND district = $2',
        [sheet.roll, sheet.town],
      );
      const { rows } = await client.query(
        'INSERT INTO work_sheets (roll, district, number) VALUES ($1, $2, $3) RETURNING id',
        [sheet.roll, sheet.town, last[0].n + 1],
      );
      sheet.id = rows[0].id;
      for (let p = 0; p < sheet.customers.length; p++) {
        await client.query(
          'INSERT INTO work_sheet_customers (sheet_id, customer_id, position) VALUES ($1, $2, $3)',
          [sheet.id, sheet.customers[p].id, p + 1],
        );
      }
    }

    // Godkendte rul: hver seddel får en dag og en medarbejder. Er der flere sedler end pladser,
    // får dagen en seddel mere i rækkefølgen.
    for (const run of runs) {
      const list = sheets.filter((s) => s.roll === run.roll);
      if (list.length === 0 || run.slots.length === 0) continue;
      const { rows } = await client.query(
        `INSERT INTO roll_runs (roll, year, month, approved_at, approved_by) VALUES ($1, $2, $3, now(), $4)
         ON CONFLICT (roll, year, month) DO UPDATE SET approved_at = now(), approved_by = EXCLUDED.approved_by
         RETURNING id`,
        [run.roll, run.year, run.month, chefs[0]?.id ?? null],
      );
      for (let i = 0; i < list.length; i++) {
        const slot = run.slots[i % run.slots.length];
        const dayOrder = Math.floor(i / run.slots.length) + 1;
        await client.query(
          'INSERT INTO sheet_assignments (run_id, sheet_id, worker_id, work_date, day_order) VALUES ($1, $2, $3, $4, $5)',
          [rows[0].id, list[i].id, slot.worker, slot.date, dayOrder],
        );
        // Medarbejderen huskes på sedlen og foreslås, næste gang rullet kommer.
        await client.query('UPDATE work_sheets SET default_worker_id = $1 WHERE id = $2', [slot.worker, list[i].id]);
      }
    }

    await client.query('COMMIT');
    return { customers: customers.length, sheets: sheets.length };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const index = process.argv.indexOf('--til');
  const end = index > 0 ? process.argv[index + 1] : DEFAULT_END;
  const start = todayInDenmark();
  const pool = createPool(process.env.DATABASE_URL);
  try {
    const result = await addDemoData(pool, createEncryption(process.env.ENCRYPTION_KEY), { start, end });
    console.log(`Lagde ${result.customers} testkunder ind på ${result.sheets} arbejdssedler.`);
    console.log(`Medarbejderne har en seddel hver hverdag fra ${start} til ${end}.`);
  } catch (error) {
    console.error(`Fejl: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
