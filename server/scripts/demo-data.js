// Demodata til censor og eksaminator (npm run db:demodata).
//
//   npm run db:demodata                       fra i dag til og med 10. januar 2027
//   npm run db:demodata -- --til 2027-01-10   en anden slutdato
//
// Scriptet fjerner testkunderne (@eksempel.dk), deres sedler og de rul, der derefter står tomme,
// og lægger testkunderne fra test-customers.js ind igen. Rigtige kunder og brugere røres ikke.
//
// Bagefter ser det sådan ud:
// - Alle rul, der starter senest på slutdatoen, er godkendt. Hver medarbejder har sine egne byer i rullet
//   og tager én seddel om dagen, så de aldrig kører i samme by samme dag. Weekender og helligdage er fri.
// - Rul, der starter efter slutdatoen, fx 3. og 4. rul i januar, er ikke godkendt. Sedlerne mangler
//   medarbejder og dag, men medarbejderen fra sidste gang foreslås. Kunderne i Flauenskjold er nye
//   fra januar og står ikke på en seddel. Så har chefen noget at ordne, før rullet kan godkendes.
import { fileURLToPath } from 'node:url';
import { createPool } from '../src/db.js';
import { createEncryption } from '../src/lib/encryption.js';
import { isoDate, rollDays, todayInDenmark } from '../src/lib/rolls.js';
import { buildTestCustomers, insertCustomers, insertSheets, planSheets } from './test-customers.js';

const DEFAULT_END = '2027-01-10';

// Byen uden arbejdsseddel. Kunderne er nye og pudses ikke i de måneder, hvor deres rul er godkendt.
const NEW_TOWN = 'Flauenskjold';

// Helligdage i perioden (måned-dag), hvor der ikke pudses.
const HOLIDAYS = ['12-25', '12-26', '01-01'];

// Mandag til fredag og ikke en helligdag.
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
// days er rullets hverdage med dagene i perioden først, så de altid får en seddel.
export function planRuns(start, end) {
  const runs = [];
  for (const { year, month } of monthsFromTo(start, end)) {
    for (const roll of [1, 2, 3, 4]) {
      const { from, to } = rollDays(roll, year, month);
      if (isoDate(year, month, from) > end) continue;
      const all = [];
      for (let d = from; d <= to; d++) {
        const iso = isoDate(year, month, d);
        if (isWorkday(iso)) all.push(iso);
      }
      const inside = [];
      const after = [];
      const before = [];
      for (const d of all) {
        if (d >= start && d <= end) inside.push(d);
        else if (d > end) after.push(d);
        else before.push(d);
      }
      runs.push({ roll, year, month, days: [...inside, ...after, ...before], inside: inside.length });
    }
  }
  return runs;
}

// Hver medarbejders sedler i rullet fordeles på rullets dage, én om dagen. Er der flere sedler end dage,
// får de sidste dage en seddel mere.
export function scheduleRun(run, sheets, workers) {
  const result = [];
  const counted = new Map(); // medarbejder (lane) → antal sedler fordelt indtil nu
  for (const sheet of sheets) {
    if (sheet.roll !== run.roll) continue;
    const i = counted.get(sheet.lane) ?? 0;
    counted.set(sheet.lane, i + 1);
    result.push({
      sheet,
      worker: workers[sheet.lane],
      date: run.days[i % run.days.length],
      day_order: Math.floor(i / run.days.length) + 1,
    });
  }
  return result;
}

// Lægger testkunderne ind igen og fordeler sedlerne på hverdage og medarbejdere fra start til end.
// Enten gemmes det hele eller intet, så en fejl ikke efterlader halve data.
export async function addDemoData(pool, encryption, { start, end }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: users } = await client.query("SELECT id FROM users WHERE role = 'medarbejder' ORDER BY id LIMIT 2");
    if (users.length < 2) throw new Error('Der skal være to medarbejdere. Opret dem først med npm run user:create.');
    const workers = [users[0].id, users[1].id];
    const { rows: chefs } = await client.query("SELECT id FROM users WHERE role = 'chef' ORDER BY id LIMIT 1");

    // Ryd op: testkunderne, deres sedler og de rul, der står tomme bagefter.
    await client.query("DELETE FROM customers WHERE email LIKE '%@eksempel.dk'");
    await client.query('DELETE FROM work_sheets ws WHERE NOT EXISTS (SELECT 1 FROM work_sheet_customers w WHERE w.sheet_id = ws.id)');
    await client.query('DELETE FROM roll_runs r WHERE NOT EXISTS (SELECT 1 FROM sheet_assignments a WHERE a.run_id = r.id)');

    const runs = planRuns(start, end);
    const customers = buildTestCustomers();
    for (const c of customers) {
      if (c.district !== NEW_TOWN) continue;
      const approved = new Set();
      for (const r of runs) {
        if (r.roll === c.roll) approved.add(r.month);
      }
      const months = [];
      for (const m of c.months) {
        if (!approved.has(m)) months.push(m);
      }
      c.months = months;
    }
    await insertCustomers(client, customers, encryption);
    const sheets = planSheets(customers);
    await insertSheets(client, sheets);

    let missing = 0;
    for (const run of runs) {
      const perLane = new Map(); // medarbejder (lane) → antal sedler i rullet
      for (const s of sheets) {
        if (s.roll === run.roll) perLane.set(s.lane, (perLane.get(s.lane) ?? 0) + 1);
      }
      for (const count of perLane.values()) {
        missing += Math.max(0, run.inside - count);
      }
      const { rows } = await client.query(
        `INSERT INTO roll_runs (roll, year, month, approved_at, approved_by) VALUES ($1, $2, $3, now(), $4)
         ON CONFLICT (roll, year, month) DO UPDATE SET approved_at = now(), approved_by = EXCLUDED.approved_by
         RETURNING id`,
        [run.roll, run.year, run.month, chefs[0]?.id ?? null],
      );
      for (const a of scheduleRun(run, sheets, workers)) {
        await client.query(
          'INSERT INTO sheet_assignments (run_id, sheet_id, worker_id, work_date, day_order) VALUES ($1, $2, $3, $4, $5)',
          [rows[0].id, a.sheet.id, a.worker, a.date, a.day_order],
        );
        // Medarbejderen huskes på sedlen og foreslås, næste gang rullet kommer.
        await client.query('UPDATE work_sheets SET default_worker_id = $1 WHERE id = $2', [a.worker, a.sheet.id]);
      }
    }

    await client.query('COMMIT');
    return { customers: customers.length, sheets: sheets.length, missing };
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
    if (result.missing) {
      console.log(`Advarsel: ${result.missing} hverdage mangler en seddel. Vælg en tidligere slutdato.`);
    } else {
      console.log(`Medarbejderne har en seddel hver hverdag fra ${start} til ${end}.`);
    }
  } catch (error) {
    console.error(`Fejl: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
