// Chefens del af serveren: rul og arbejdssedler. Kun chefen og demobrugeren kan bruge den.
//
// Det kan chefens sider spørge om (måneden sendes med som ?year=2026&month=11):
//   GET    /workers                          Medarbejderne, der kan få en seddel.
//   GET    /                                 Rullene i måneden med status, fx "3 kunder mangler arbejdsseddel".
//   GET    /week?from=2026-11-23             Ugeoversigten: hvem tager hvilke sedler hvilken dag (C10).
//   PUT    /days/:date/order                 Rækkefølgen på sedlerne for en medarbejder på en dag.
//   GET    /:roll                            Ét rul: postnumre og byer, sedler og hvad der mangler, før det kan godkendes.
//   GET    /:roll/towns/:town                Én by i rullet: kunder uden seddel og sedlerne med deres kunder.
//   POST   /:roll/sheets                     Opret en ny arbejdsseddel i en by med de valgte kunder.
//   POST   /sheets/:id/customers             Tilføj kunder til en seddel. Står de på en anden seddel, flyttes de.
//   DELETE /sheets/:id/customers/:customerId Fjern en kunde fra sedlen. Kunden kommer tilbage under "Uden arbejdsseddel".
//   PUT    /sheets/:id/order                 Ny rækkefølge på sedlen.
//   PUT    /:roll/sheets/:id/assignment      Giv sedlen en medarbejder og en dag i denne måned.
//   POST   /:roll/towns/:town/move           Flyt hele byen til et andet rul permanent. Sedlerne flytter med.
//   POST   /:roll/skips                      Spring en kunde over i denne måned, fx fordi kunden har meldt afbud.
//   DELETE /:roll/skips/:customerId          Fortryd: kunden skal alligevel pudses.
//   POST   /:roll/approve                    Godkend rullet. Først da kan medarbejderne se sedlerne.
//
// "By" er kundens bystednavn, fx Flauenskjold, eller postbyen, hvis bystednavnet er tomt.
// Rullene hedder 1., 2., 3. og 4. rul (:roll er nummeret). De starter altid den 1., 6., 15. og 24.
// i måneden, de dage chefen skriver på papkortet (rollDays i lib/rolls.js).
//
// ════════ Sådan hænger det sammen ════════
// I dag sorterer chefen papkortene i bunker efter rul og by og skriver en arbejdsseddel til hver medarbejder.
// Systemet gør det samme i fire trin:
//
//   1. Hvem skal pudses? En kunde skal pudses i et rul, når kunden er aktiv, har rullet på kortet,
//      og måneden står på kortet (fx 4. rul og november). Det står i DUE_CUSTOMERS.
//   2. Arbejdssedler. Chefen samler kunderne i en by på en seddel, fx "Flauenskjold 1", i den rækkefølge,
//      de skal pudses. Sedlen huskes, så næste gang rullet kommer, ligger kunderne allerede på den,
//      og chefen skal ikke sortere kortene igen. Det er kernen i løsningen.
//   3. Medarbejder og dag. Hver seddel får en medarbejder og en dag i denne måned. Medarbejderen fra
//      sidste gang foreslås, men chefen bestemmer.
//   4. Godkend. Rullet kan kun godkendes, når ingen kunder mangler en seddel, og ingen sedler mangler
//      medarbejder eller dag. Så kan ingen kunde blive glemt. Først når rullet er godkendt, kan
//      medarbejderne se sedlerne på telefonen (se route.js).
//
// Tallene og problemerne, chefen ser på skærmen, laves af den samme funktion (summarize), som
// godkendelsen bruger. Så kan skærmen aldrig sige "klar", mens serveren siger nej, eller omvendt.
import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../middleware/auth.js';
import { isoDate, lastDayOfMonth, monthOf, monthsBetween, rollDays } from '../lib/rolls.js';

// Regler for det, chefens sider sender. Forkerte værdier afvises, før databasen bliver spurgt.
// Et rul er 1, 2, 3 eller 4.
const rollSchema = z.coerce.number().int().min(1).max(4);
// Et id er et positivt heltal, fx 12.
const idSchema = z.coerce.number().int().positive();
// År og måned, fx 2026 og 11.
const periodSchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100),
  month: z.coerce.number().int().min(1).max(12),
});
// En liste med mindst én og højst 500 kunder.
const customerIdsSchema = z.object({ customer_ids: z.array(idSchema).min(1).max(500) });

// Forespørgslen, der finder de kunder, der skal pudses i en måned, med alt det, der hører til dem.
// Den bruges både af chefens sider og af medarbejderens telefon (route.js).
// $1 er året, $2 er måneden, og $3 er rullet (eller null for alle rul).
//
// Læs den i tre dele:
//   1. WHERE (nederst) vælger kunderne: aktive kunder med et rul, hvor måneden står på kortet,
//      og som ikke er sprunget over i måneden.
//   2. LEFT JOIN henter det, der hører til hver kunde: sedlen, medarbejderen, dagen og besøget.
//      LEFT betyder "hvis det findes". En kunde uden seddel kommer altså stadig med, bare med tomme felter.
//      Det er netop de kunder, chefen skal se under "Uden arbejdsseddel".
//   3. SELECT (øverst) vælger de oplysninger, siderne skal bruge.
//      Priser og nøglekode sendes ikke med. Der står kun, om kunden har dem.
export const DUE_CUSTOMERS = `
  SELECT c.id, c.name, c.address, c.postal_code, c.city, c.district,
         COALESCE(c.district, c.city) AS town,         -- byen: bystednavnet, ellers postbyen
         c.roll, c.notes, c.phone,
         c.price_outside IS NOT NULL AS outside,       -- skal have pudset ude
         c.price_inside IS NOT NULL AS inside,         -- skal have pudset inde
         c.key_code_enc IS NOT NULL AS has_key_code,  -- har kunden en nøglekode?
         ws.id AS sheet_id, ws.number AS sheet_number, ws.default_worker_id,
         wsc.position,
         r.approved_at,
         a.id AS assignment_id, a.worker_id, u.name AS worker_name,
         to_char(a.work_date, 'YYYY-MM-DD') AS work_date, a.day_order,
         v.result AS visit_result
  FROM customers c
  -- Hvilken seddel står kunden på? Kun en seddel i kundens eget rul tæller.
  LEFT JOIN work_sheet_customers wsc ON wsc.customer_id = c.id
  LEFT JOIN work_sheets ws ON ws.id = wsc.sheet_id AND ws.roll = c.roll
  -- Rullet i denne måned. Det findes først, når chefen har ændret noget i det.
  LEFT JOIN roll_runs r ON r.roll = c.roll AND r.year = $1 AND r.month = $2
  -- Hvem tager sedlen, og hvilken dag?
  LEFT JOIN sheet_assignments a ON a.run_id = r.id AND a.sheet_id = ws.id
  LEFT JOIN users u ON u.id = a.worker_id
  -- Har medarbejderen allerede trykket ved kunden i denne måned?
  LEFT JOIN visits v ON v.assignment_id = a.id AND v.customer_id = c.id
  WHERE c.status = 'aktiv'
    AND c.roll IS NOT NULL
    AND $2 = ANY(c.months)                          -- måneden står på kortet
    AND ($3::int IS NULL OR c.roll = $3)            -- kun ét rul, hvis der er valgt et
    AND NOT EXISTS (SELECT 1 FROM run_skips s WHERE s.run_id = r.id AND s.customer_id = c.id)
  -- Sorteret som chefens bunker: rul, postnummer, by, seddel og pladsen på sedlen.
  ORDER BY c.roll, c.postal_code, town, ws.number NULLS FIRST, wsc.position, c.name`;

// Lægger kunderne i et rul sammen til tal og sedler: hvor mange der er, hvor mange der står
// på en seddel, og hvor mange der er pudset. Den samme funktion bruges til det, chefen ser,
// og til godkendelsen. Så er skærmen og godkendelsen altid enige.
function summarize(customers) {
  const sheets = new Map();
  const unplacedByTown = new Map();
  let placed = 0;
  let visited = 0;

  for (const c of customers) {
    if (c.visit_result) visited += 1;
    // Det mest sandsynlige først: kunden står på en seddel.
    if (c.sheet_id) {
      placed += 1;
      if (!sheets.has(c.sheet_id)) {
        sheets.set(c.sheet_id, {
          id: c.sheet_id,
          name: `${c.town} ${c.sheet_number}`,
          town: c.town,
          number: c.sheet_number,
          customers: 0,
          visited: 0,
          worker_id: c.worker_id,
          worker_name: c.worker_name,
          work_date: c.work_date,
          day_order: c.day_order,
          suggested_worker_id: c.default_worker_id,
        });
      }
      const sheet = sheets.get(c.sheet_id);
      sheet.customers += 1;
      if (c.visit_result) sheet.visited += 1;
    } else {
      // Kunden står ikke på en seddel. Tælles pr. by.
      unplacedByTown.set(c.town, (unplacedByTown.get(c.town) ?? 0) + 1);
    }
  }

  // Sedler, der mangler medarbejder eller dag.
  const sheetList = [...sheets.values()];
  const unassigned = [];
  for (const s of sheetList) {
    if (!s.worker_id || !s.work_date) unassigned.push(s);
  }

  // Det, der skal være i orden, før rullet kan godkendes. Hvert problem har en by eller en seddel,
  // så brugerfladen kan lave en knap, der fører direkte derhen.
  const problems = [];
  for (const [town, count] of unplacedByTown) {
    problems.push({ type: 'uden_seddel', town, count });
  }
  for (const sheet of unassigned) {
    problems.push({ type: 'mangler_tildeling', sheet_id: sheet.id, sheet: sheet.name, town: sheet.town });
  }

  return {
    customers: customers.length,
    placed,
    unplaced: customers.length - placed,
    visited,
    sheets: sheetList,
    unassigned_sheets: unassigned.length,
    problems,
  };
}

// Den status, der står på rullets kort: færdig, i gang, godkendt, ikke klar eller klar.
function statusFor(summary, approvedAt) {
  if (approvedAt && summary.customers > 0 && summary.visited === summary.customers) return 'faerdig';
  if (approvedAt && summary.visited > 0) return 'i_gang';
  if (approvedAt) return 'godkendt';
  return summary.problems.length ? 'ikke_klar' : 'klar';
}

// Ruterne sættes på /api/rolls i app.js. Demobrugeren må det samme som chefen (Vagt 2B i middleware/auth.js).
export function rollsRouter({ pool }) {
  const router = Router();
  router.use(requireRole('chef'));

  // ════════ Hjælpefunktioner ════════

  // Kører flere ændringer som én samlet ændring: enten gemmes det hele, eller intet bliver gemt.
  // Går noget galt halvvejs, rulles alt tilbage (ROLLBACK).
  async function inTransaction(work) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  // Kunderne, der skal pudses i måneden. Med roll kun dem i ét rul (se DUE_CUSTOMERS øverst i filen).
  async function dueCustomers(year, month, roll = null) {
    const { rows } = await pool.query(DUE_CUSTOMERS, [year, month, roll]);
    return rows;
  }

  // Rullets første og sidste dag i måneden, fx 2026-11-24 og 2026-11-30.
  function rollDates(roll, year, month) {
    const days = rollDays(roll, year, month);
    return { from: isoDate(year, month, days.from), to: isoDate(year, month, days.to) };
  }

  // Finder rullet i måneden. Findes det ikke endnu, oprettes det. Det sker først, når chefen ændrer noget i det.
  async function ensureRun(client, roll, year, month) {
    const found = await client.query(
      'SELECT id, approved_at FROM roll_runs WHERE roll = $1 AND year = $2 AND month = $3',
      [roll, year, month],
    );
    if (found.rows[0]) return found.rows[0];

    const created = await client.query(
      'INSERT INTO roll_runs (roll, year, month) VALUES ($1, $2, $3) RETURNING id, approved_at',
      [roll, year, month],
    );
    return created.rows[0];
  }

  // Tjekker, at kunderne findes, er aktive og hører til samme rul og by som sedlen.
  async function assertCustomersFit(client, sheet, customerIds) {
    const { rows } = await client.query(
      `SELECT id FROM customers
       WHERE id = ANY($1::int[]) AND status = 'aktiv' AND roll = $2 AND COALESCE(district, city) = $3`,
      [customerIds, sheet.roll, sheet.district],
    );
    // Fandt databasen ikke alle kunderne, passer mindst én af dem ikke til sedlen.
    if (rows.length !== new Set(customerIds).size) {
      const error = new Error('Kunderne skal være aktive og høre til samme rul og by som sedlen.');
      error.status = 400;
      throw error;
    }
  }

  // Sætter kunderne sidst på sedlen. Står en kunde på en anden seddel, flyttes den hertil.
  async function appendCustomers(client, sheetId, customerIds) {
    // Først tages kunderne af den seddel, de står på nu.
    await client.query('DELETE FROM work_sheet_customers WHERE customer_id = ANY($1::int[])', [customerIds]);
    const { rows } = await client.query(
      'SELECT COALESCE(MAX(position), 0) AS last FROM work_sheet_customers WHERE sheet_id = $1',
      [sheetId],
    );
    // Så sættes de sidst på sedlen, én efter én.
    let position = rows[0].last;
    for (const customerId of customerIds) {
      position += 1;
      await client.query(
        'INSERT INTO work_sheet_customers (sheet_id, customer_id, position) VALUES ($1, $2, $3)',
        [sheetId, customerId, position],
      );
    }
  }

  // Én arbejdsseddel. Kan også bruges midt i en ændring, der enten gemmes helt eller slet ikke.
  async function findSheet(client, id) {
    const { rows } = await client.query('SELECT id, roll, district, number FROM work_sheets WHERE id = $1', [id]);
    return rows[0];
  }

  // ════════ Se rul ════════

  // Medarbejderne, chefen kan vælge imellem, når en seddel skal have en medarbejder.
  router.get('/workers', async (req, res) => {
    const { rows } = await pool.query("SELECT id, name FROM users WHERE role = 'medarbejder' ORDER BY name");
    res.json({ workers: rows });
  });

  // Månedens rul med tal og status. Det er bunkerne på siden Rul.
  router.get('/', async (req, res) => {
    const { year, month } = periodSchema.parse(req.query);
    const customers = await dueCustomers(year, month);

    // Kunderne delt op efter rul.
    const byRoll = new Map();
    for (const c of customers) {
      if (!byRoll.has(c.roll)) byRoll.set(c.roll, []);
      byRoll.get(c.roll).push(c);
    }

    // Tal og status for hvert rul.
    const rolls = [];
    for (const [roll, list] of byRoll) {
      const summary = summarize(list);
      const approvedAt = list[0].approved_at;
      rolls.push({
        roll,
        ...rollDates(roll, year, month),
        approved_at: approvedAt,
        status: statusFor(summary, approvedAt),
        customers: summary.customers,
        unplaced: summary.unplaced,
        visited: summary.visited,
        sheets: summary.sheets.length,
        unassigned_sheets: summary.unassigned_sheets,
        problems: summary.problems,
      });
    }
    res.json({ year, month, rolls });
  });

  // ════════ Ugeoversigt ════════
  // Mandag til fredag i en uge. Viser kun det, chefen selv har tildelt: systemet foreslår ikke dage.
  router.get('/week', async (req, res) => {
    // Ugens fem dage fra mandag (from).
    const from = z.iso.date().parse(req.query.from);
    const days = [];
    for (let i = 0; i < 5; i++) {
      const d = new Date(`${from}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() + i);
      days.push(d.toISOString().slice(0, 10));
    }
    const to = days[4];

    // Ugen kan gå hen over et månedsskifte, så kunderne hentes for begge måneder.
    const months = monthsBetween(from, to);
    const customers = [];
    for (const ym of months) {
      const { year, month } = monthOf(ym);
      customers.push(...(await dueCustomers(year, month)));
    }

    // Sedler med medarbejder og dag i ugen. Med hver seddel følger, hvor mange kunder der skal pudses,
    // og hvor mange der er klaret.
    const sheets = new Map();
    for (const c of customers) {
      if (!c.assignment_id || !c.work_date || c.work_date < from || c.work_date > to) continue;
      if (!sheets.has(c.assignment_id)) {
        sheets.set(c.assignment_id, {
          assignment_id: c.assignment_id,
          sheet_id: c.sheet_id,
          name: `${c.town} ${c.sheet_number}`,
          town: c.town,
          roll: c.roll,
          worker_id: c.worker_id,
          worker_name: c.worker_name,
          work_date: c.work_date,
          day_order: c.day_order,
          approved: Boolean(c.approved_at),
          customers: 0,
          visited: 0,
        });
      }
      const sheet = sheets.get(c.assignment_id);
      sheet.customers += 1;
      if (c.visit_result) sheet.visited += 1;
    }

    // Sedler, der mangler medarbejder eller dag i de måneder, ugen ligger i. Dem skal chefen fordele.
    const unassigned = [];
    for (const ym of months) {
      const { year, month } = monthOf(ym);
      const monthCustomers = [];
      for (const c of customers) {
        if (!c.work_date || c.work_date.startsWith(ym)) monthCustomers.push(c);
      }
      for (const sheet of summarize(monthCustomers).sheets) {
        if (sheet.worker_id && sheet.work_date) continue;
        const roll = monthCustomers.find((c) => c.sheet_id === sheet.id)?.roll;
        if (!unassigned.some((u) => u.sheet_id === sheet.id)) {
          unassigned.push({
            sheet_id: sheet.id, name: sheet.name, town: sheet.town, roll, year, month, customers: sheet.customers,
            // Medarbejderen, der havde sedlen sidst. Foreslås, men chefen bestemmer.
            suggested_worker_id: sheet.suggested_worker_id ?? null,
          });
        }
      }
    }

    // Medarbejderne er rækkerne i skemaet. avatar er tidspunktet, hvor deres billede sidst blev skiftet, eller null.
    const { rows: workers } = await pool.query(
      "SELECT id, name, avatar_updated_at AS avatar FROM users WHERE role = 'medarbejder' ORDER BY name",
    );
    // Sedlerne i den rækkefølge, chefen har valgt for hver dag.
    const list = [...sheets.values()].sort((a, b) => a.day_order - b.day_order || a.name.localeCompare(b.name, 'da'));
    res.json({ days, workers, sheets: list, unassigned });
  });

  // Ny rækkefølge for sedlerne på en dag. Brugerfladen sender sedlerne i den nye rækkefølge.
  router.put('/days/:date/order', async (req, res) => {
    const date = z.iso.date().parse(req.params.date);
    const { assignment_ids } = z.object({ assignment_ids: z.array(idSchema).min(1).max(20) }).parse(req.body);
    const result = await inTransaction(async (client) => {
      const { rows } = await client.query(
        'SELECT id FROM sheet_assignments WHERE id = ANY($1::int[]) AND work_date = $2',
        [assignment_ids, date],
      );
      // Alle sedlerne skal ligge på den dag. Ellers gemmes intet.
      if (rows.length !== new Set(assignment_ids).size) return 'mismatch';
      for (let i = 0; i < assignment_ids.length; i++) {
        await client.query('UPDATE sheet_assignments SET day_order = $1 WHERE id = $2', [i + 1, assignment_ids[i]]);
      }
      return 'ok';
    });
    if (result === 'mismatch') return res.status(400).json({ error: 'Sedlerne skal alle ligge på dagen.' });
    res.status(204).end();
  });

  // Ét rul: postnumrene med deres byer, sedlerne og det, der mangler, før rullet kan godkendes.
  router.get('/:roll', async (req, res) => {
    const roll = rollSchema.parse(req.params.roll);
    const { year, month } = periodSchema.parse(req.query);
    const customers = await dueCustomers(year, month, roll);
    if (customers.length === 0) return res.status(404).json({ error: 'Ingen kunder i dette rul i måneden.' });

    // Postnummer → byer. Hver by har sine egne tal, så kortene kan vise fx "4 af 7 på arbejdssedler".
    const postalCodes = new Map();
    for (const c of customers) {
      if (!postalCodes.has(c.postal_code)) {
        postalCodes.set(c.postal_code, { postal_code: c.postal_code, city: c.city, towns: new Map() });
      }
      const towns = postalCodes.get(c.postal_code).towns;
      if (!towns.has(c.town)) towns.set(c.town, []);
      towns.get(c.town).push(c);
    }

    // Tal for hver by, fx hvor mange kunder der står på en seddel.
    const result = [];
    for (const p of postalCodes.values()) {
      const towns = [];
      for (const [town, list] of p.towns) {
        const s = summarize(list);
        towns.push({ town, customers: s.customers, placed: s.placed, unplaced: s.unplaced, sheets: s.sheets.length, unassigned_sheets: s.unassigned_sheets });
      }
      result.push({ postal_code: p.postal_code, city: p.city, towns });
    }

    // Tal for hele rullet og listen over det, der mangler.
    const summary = summarize(customers);
    const approvedAt = customers[0].approved_at;
    res.json({
      roll,
      year,
      month,
      ...rollDates(roll, year, month),
      approved_at: approvedAt,
      status: statusFor(summary, approvedAt),
      customers: summary.customers,
      unplaced: summary.unplaced,
      postal_codes: result,
      sheets: summary.sheets,
      problems: summary.problems,
    });
  });

  // Én by i rullet: kunderne uden seddel og hver seddel med sine kunder i rækkefølge.
  // Det er siden, hvor chefen laver arbejdssedlerne.
  router.get('/:roll/towns/:town', async (req, res) => {
    const roll = rollSchema.parse(req.params.roll);
    const town = z.string().trim().min(1).max(100).parse(req.params.town);
    const { year, month } = periodSchema.parse(req.query);
    // Byens kunder deles i dem uden seddel og dem på hver seddel.
    const customers = [];
    const unplaced = [];
    const bySheet = new Map();
    for (const c of await dueCustomers(year, month, roll)) {
      if (c.town !== town) continue;
      customers.push(c);
      // Det mest sandsynlige først: kunden står på en seddel.
      if (c.sheet_id) {
        if (!bySheet.has(c.sheet_id)) bySheet.set(c.sheet_id, []);
        bySheet.get(c.sheet_id).push(publicCustomer(c));
      } else {
        // Kunden mangler en seddel.
        unplaced.push(publicCustomer(c));
      }
    }

    // Alle sedler i byen kommer med, også dem uden kunder i denne måned, så chefen kan tilføje kunder til dem.
    const { rows: sheetRows } = await pool.query(
      'SELECT id, number FROM work_sheets WHERE roll = $1 AND district = $2 ORDER BY number',
      [roll, town],
    );
    const summary = summarize(customers);
    const sheets = [];
    for (const row of sheetRows) {
      const info = summary.sheets.find((s) => s.id === row.id);
      sheets.push({
        ...(info ?? { id: row.id, name: `${town} ${row.number}`, town, number: row.number, customers: 0 }),
        customer_list: bySheet.get(row.id) ?? [],
      });
    }

    // Kunder i byen, der er sprunget over i denne måned. De vises for sig, så chefen kan fortryde.
    const { rows: skipped } = await pool.query(
      `SELECT c.id, c.name, c.address FROM run_skips s
       JOIN roll_runs r ON r.id = s.run_id
       JOIN customers c ON c.id = s.customer_id
       WHERE r.roll = $1 AND r.year = $2 AND r.month = $3 AND COALESCE(c.district, c.city) = $4
       ORDER BY c.name`,
      [roll, year, month, town],
    );

    res.json({
      roll,
      town,
      approved_at: customers[0]?.approved_at ?? null,
      unplaced,
      sheets,
      skipped,
    });
  });

  // ════════ Arbejdssedler ════════

  // Opret en ny arbejdsseddel i en by med de kunder, chefen har markeret.
  router.post('/:roll/sheets', async (req, res) => {
    const roll = rollSchema.parse(req.params.roll);
    const { town, customer_ids } = z
      .object({ town: z.string().trim().min(1).max(100) })
      .and(customerIdsSchema)
      .parse(req.body);

    const sheetId = await inTransaction(async (client) => {
      // a) Næste nummer i byen, fx Flauenskjold 2, hvis der allerede er en Flauenskjold 1.
      const { rows: numbers } = await client.query(
        'SELECT COALESCE(MAX(number), 0) + 1 AS next FROM work_sheets WHERE roll = $1 AND district = $2',
        [roll, town],
      );
      // b) Opret sedlen. Databasen tillader ikke to sedler med samme nummer i samme rul og by.
      const { rows } = await client.query(
        'INSERT INTO work_sheets (roll, district, number) VALUES ($1, $2, $3) RETURNING id, roll, district, number',
        [roll, town, numbers[0].next],
      );
      // c) Tjek kunderne, og sæt dem på sedlen i den valgte rækkefølge.
      await assertCustomersFit(client, rows[0], customer_ids);
      await appendCustomers(client, rows[0].id, customer_ids);
      return rows[0].id;
    });
    res.status(201).json({ sheet_id: sheetId });
  });

  // Tilføj kunder til en seddel, der findes. Kunderne skal høre til sedlens rul og by.
  router.post('/sheets/:id/customers', async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const { customer_ids } = customerIdsSchema.parse(req.body);
    const found = await inTransaction(async (client) => {
      const sheet = await findSheet(client, id);
      if (!sheet) return false;
      await assertCustomersFit(client, sheet, customer_ids);
      await appendCustomers(client, id, customer_ids);
      return true;
    });
    if (!found) return res.status(404).json({ error: 'Sedlen findes ikke.' });
    res.status(204).end();
  });

  // Tag en kunde af sedlen. Kunden står så under "uden seddel" igen.
  router.delete('/sheets/:id/customers/:customerId', async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const customerId = idSchema.parse(req.params.customerId);
    const { rowCount } = await pool.query(
      'DELETE FROM work_sheet_customers WHERE sheet_id = $1 AND customer_id = $2',
      [id, customerId],
    );
    if (rowCount === 0) return res.status(404).json({ error: 'Kunden står ikke på sedlen.' });
    res.status(204).end();
  });

  // Ny rækkefølge på sedlen. Chefen ser kun de kunder, der skal pudses i måneden,
  // så listen kan være kortere end sedlen. Kunder, der ikke vises, bliver på deres plads.
  // De viste kunder bytter kun plads med hinanden.
  router.put('/sheets/:id/order', async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const { customer_ids } = customerIdsSchema.parse(req.body);
    const result = await inTransaction(async (client) => {
      const { rows } = await client.query(
        'SELECT customer_id, position FROM work_sheet_customers WHERE sheet_id = $1 ORDER BY position FOR UPDATE',
        [id],
      );
      if (rows.length === 0) return 'not_found';
      // Står alle kunderne på listen på sedlen, og står ingen af dem to gange?
      const onSheet = new Set();
      for (const r of rows) onSheet.add(r.customer_id);
      const listed = new Set(customer_ids);
      if (listed.size !== customer_ids.length) return 'mismatch'; // samme kunde to gange
      for (const c of customer_ids) {
        if (!onSheet.has(c)) return 'mismatch';
      }

      // De pladser, de viste kunder står på nu, fx 1, 2, 4, 5 hvis nr. 3 ikke skal pudses i måneden.
      const slots = [];
      for (const r of rows) {
        if (listed.has(r.customer_id)) slots.push(r.position);
      }
      // Giv de viste kunder de samme pladser, bare i den nye rækkefølge.
      for (let i = 0; i < customer_ids.length; i++) {
        await client.query(
          'UPDATE work_sheet_customers SET position = $1 WHERE sheet_id = $2 AND customer_id = $3',
          [slots[i], id, customer_ids[i]],
        );
      }
      return 'ok';
    });
    if (result === 'not_found') return res.status(404).json({ error: 'Sedlen findes ikke eller er tom.' });
    if (result === 'mismatch') return res.status(400).json({ error: 'En af kunderne står ikke på sedlen. Opdater siden og prøv igen.' });
    res.status(204).end();
  });

  // ════════ Medarbejder og dag ════════

  // Giv sedlen en medarbejder og en dag i denne måned. Begge kan være tomme, hvis chefen fjerner dem.
  router.put('/:roll/sheets/:id/assignment', async (req, res) => {
    const roll = rollSchema.parse(req.params.roll);
    const id = idSchema.parse(req.params.id);
    const { year, month } = periodSchema.parse(req.query);
    const body = z
      .object({
        worker_id: idSchema.nullable(),
        work_date: z.iso.date().nullable(),
        day_order: z.coerce.number().int().min(1).max(20).default(1),
      })
      .parse(req.body);

    // Dagen skal ligge i måneden, så sedlen ikke ender i et andet rul.
    if (body.work_date) {
      const first = isoDate(year, month, 1);
      const last = isoDate(year, month, lastDayOfMonth(year, month));
      if (body.work_date < first || body.work_date > last) {
        return res.status(400).json({ error: 'Dagen skal ligge i samme måned som rullet.', fields: [{ field: 'work_date' }] });
      }
    }

    const result = await inTransaction(async (client) => {
      const sheet = await findSheet(client, id);
      if (!sheet || sheet.roll !== roll) return 'not_found';
      // Medarbejderen skal findes og have rollen medarbejder.
      if (body.worker_id) {
        const { rows } = await client.query("SELECT 1 FROM users WHERE id = $1 AND role = 'medarbejder'", [body.worker_id]);
        if (!rows[0]) return 'bad_worker';
      }
      // Gem medarbejder og dag. Har sedlen allerede en i måneden, erstattes den.
      const run = await ensureRun(client, roll, year, month);
      await client.query(
        `INSERT INTO sheet_assignments (run_id, sheet_id, worker_id, work_date, day_order)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (run_id, sheet_id)
         DO UPDATE SET worker_id = EXCLUDED.worker_id, work_date = EXCLUDED.work_date, day_order = EXCLUDED.day_order`,
        [run.id, id, body.worker_id, body.work_date, body.day_order],
      );
      // Medarbejderen huskes og foreslås, næste gang rullet kommer.
      if (body.worker_id) {
        await client.query('UPDATE work_sheets SET default_worker_id = $1 WHERE id = $2', [body.worker_id, id]);
      }
      return 'ok';
    });
    if (result === 'not_found') return res.status(404).json({ error: 'Sedlen findes ikke i dette rul.' });
    if (result === 'bad_worker') return res.status(400).json({ error: 'Vælg en medarbejder.', fields: [{ field: 'worker_id' }] });
    res.status(204).end();
  });

  // ════════ Flyt hele byen ════════
  // Når en by vokser, flytter chefen typisk hele byen til et andet rul (heuristisk evaluering, fund 53).
  // Kunderne og sedlerne flytter med, så rækkefølgen på sedlerne ikke skal laves igen.
  router.post('/:roll/towns/:town/move', async (req, res) => {
    const roll = rollSchema.parse(req.params.roll);
    const town = z.string().trim().min(1).max(100).parse(req.params.town);
    const { to_roll } = z.object({ to_roll: rollSchema }).parse(req.body);
    if (to_roll === roll) return res.status(400).json({ error: 'Vælg et andet rul.', fields: [{ field: 'to_roll' }] });

    const moved = await inTransaction(async (client) => {
      // a) Kunderne i byen får det nye rul.
      const { rows: customers } = await client.query(
        `UPDATE customers SET roll = $1, updated_at = now()
         WHERE roll = $2 AND COALESCE(district, city) = $3 AND status <> 'opsagt'
         RETURNING id`,
        [to_roll, roll, town],
      );

      // b) Sedlerne flytter med. Har byen allerede sedler i det nye rul, nummereres de flyttede efter dem,
      //    fx bliver Flauenskjold 1 til Flauenskjold 3, hvis der allerede er en 1 og en 2.
      const { rows: existing } = await client.query(
        'SELECT COALESCE(MAX(number), 0) AS last FROM work_sheets WHERE roll = $1 AND district = $2',
        [to_roll, town],
      );
      await client.query(
        'UPDATE work_sheets SET roll = $1, number = number + $2 WHERE roll = $3 AND district = $4',
        [to_roll, existing[0].last, roll, town],
      );

      // c) Skriv i loggen for hver kunde, ligesom når én kunde ændres.
      for (const c of customers) {
        await client.query(
          "INSERT INTO customer_changes (user_id, customer_id, action, changed_fields) VALUES ($1, $2, 'ændret', '{roll}')",
          [req.session.user.id, c.id],
        );
      }
      return customers.length;
    });
    if (moved === 0) return res.status(404).json({ error: 'Ingen kunder i byen i dette rul.' });
    res.json({ moved });
  });

  // ════════ Spring over ════════
  // Kunden springes kun over i denne måned. Næste gang rullet kommer, er kunden med igen.

  // Spring en kunde over, fx fordi kunden har meldt afbud.
  router.post('/:roll/skips', async (req, res) => {
    const roll = rollSchema.parse(req.params.roll);
    const { year, month } = periodSchema.parse(req.query);
    const { customer_id } = z.object({ customer_id: idSchema }).parse(req.body);
    const result = await inTransaction(async (client) => {
      const { rows } = await client.query('SELECT 1 FROM customers WHERE id = $1 AND roll = $2', [customer_id, roll]);
      if (!rows[0]) return 'not_found';
      const run = await ensureRun(client, roll, year, month);
      await client.query(
        'INSERT INTO run_skips (run_id, customer_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [run.id, customer_id],
      );
      return 'ok';
    });
    if (result === 'not_found') return res.status(404).json({ error: 'Kunden findes ikke i dette rul.' });
    res.status(204).end();
  });

  // Fortryd, at en kunde springes over i måneden.
  router.delete('/:roll/skips/:customerId', async (req, res) => {
    const roll = rollSchema.parse(req.params.roll);
    const customerId = idSchema.parse(req.params.customerId);
    const { year, month } = periodSchema.parse(req.query);
    await pool.query(
      `DELETE FROM run_skips s USING roll_runs r
       WHERE s.run_id = r.id AND r.roll = $1 AND r.year = $2 AND r.month = $3 AND s.customer_id = $4`,
      [roll, year, month, customerId],
    );
    res.status(204).end();
  });

  // ════════ Godkend ════════

  // Rullet kan kun godkendes, når alle kunder står på en seddel, og alle sedler har medarbejder og dag.
  // Ellers afviser serveren og sender listen over det, der mangler, så brugerfladen kan vise det.
  router.post('/:roll/approve', async (req, res) => {
    const roll = rollSchema.parse(req.params.roll);
    const { year, month } = periodSchema.parse(req.query);
    const customers = await dueCustomers(year, month, roll);
    if (customers.length === 0) return res.status(404).json({ error: 'Ingen kunder i dette rul i måneden.' });

    const summary = summarize(customers);
    if (summary.problems.length) {
      return res.status(409).json({ error: 'Rullet er ikke klar til at blive godkendt.', problems: summary.problems });
    }
    // Alt er klar: gem, hvornår og af hvem rullet blev godkendt. Nu kan medarbejderne se sedlerne.
    await inTransaction(async (client) => {
      const run = await ensureRun(client, roll, year, month);
      await client.query(
        'UPDATE roll_runs SET approved_at = COALESCE(approved_at, now()), approved_by = COALESCE(approved_by, $1) WHERE id = $2',
        [req.session.user.id, run.id],
      );
    });
    res.status(204).end();
  });

  return router;
}

// Det, brugerfladen får at vide om en kunde i planlægningen. Ingen priser og ingen nøglekode.
function publicCustomer(c) {
  return {
    id: c.id,
    name: c.name,
    address: c.address,
    postal_code: c.postal_code,
    city: c.city,
    district: c.district,
    notes: c.notes,
    outside: c.outside,
    inside: c.inside,
    has_key_code: c.has_key_code,
    sheet_id: c.sheet_id,
    position: c.position,
    visit_result: c.visit_result,
  };
}
