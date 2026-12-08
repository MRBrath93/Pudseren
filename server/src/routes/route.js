// Dagens rute: medarbejderens side. Kun medarbejdere har adgang.
//
// Ruterne:
//   GET    /today?date=2026-11-24              Dagens arbejdssedler i den rækkefølge, chefen har valgt, med kunderne.
//   GET    /week                               De næste 14 dages godkendte sedler, så hun kan se, hvor hun skal hen.
//   GET    /customers/:id/key-code             Vis nøglekoden. Kun for kunder på medarbejderens egne sedler i dag. Logges.
//   POST   /visits                             Registrér "Pudset", "Ikke hjemme" eller "Ikke muligt".
//   DELETE /visits/:assignmentId/:customerId   Fortryd en registrering.
//
// Medarbejderen ser kun sedler fra rul, som chefen har godkendt.
//
// ════════ Sådan hænger det sammen ════════
// I dag får medarbejderen en papirseddel om morgenen og ringer til chefen, hvis en kunde ikke kunne tages.
// Her ser hun sine sedler for dagen i den rækkefølge, chefen har valgt, og trykker på én af tre knapper
// ved hver kunde:
//
//   Pudset       Alt, kunden skal have, er lavet.
//   Ikke hjemme  Hun svarer kun på, hvad der skete. Serveren regner selv ud, hvad det betyder ud fra,
//                om kunden skal have ude, inde eller begge dele (se visitOutcome). Ude kan pudses,
//                selvom kunden ikke er hjemme, men inde kan ikke.
//   Ikke muligt  Intet blev lavet. Hun vælger en grund, så chefen ved hvorfor uden at hun skal ringe.
//
// Registreringen kan fortrydes eller rettes bagefter. Hun kan kun registrere og se nøglekoder for
// kunder på sine egne sedler. Det tjekkes på serveren ved hvert kald (findOwnCustomer), ikke kun
// ved at skjule knapper i brugerfladen.
import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../middleware/auth.js';
import { DUE_CUSTOMERS } from './rolls.js';
import { monthOf, monthsBetween, todayInDenmark } from '../lib/rolls.js';

const idSchema = z.coerce.number().int().positive();

const visitSchema = z.object({
  assignment_id: idSchema,
  customer_id: idSchema,
  action: z.enum(['pudset', 'ikke_hjemme', 'ikke_muligt']),
  // Grunden kræves kun ved "Ikke muligt". "Andet" skal have en kort forklaring.
  reason: z.enum(['ingen_adgang', 'andet']).optional(),
  reason_text: z.string().trim().max(300).optional(),
});

// Hvad der faktisk blev lavet, ud fra knappen og om kunden skal have ude, inde eller begge dele.
// Medarbejderen svarer kun på, hvad der skete. Systemet regner ud, hvad det betyder.
//   Ikke hjemme + kun ude    → pudset (kort i postkassen)
//   Ikke hjemme + ude og inde → delvist: ude er pudset, inde mangler
//   Ikke hjemme + kun inde   → ikke muligt, grund: ikke hjemme
export function visitOutcome(action, customer) {
  switch (action) {
    // Det mest sandsynlige først: kunden er pudset.
    case 'pudset':
      return { result: 'pudset', outside_done: customer.outside, inside_done: customer.inside, reason: null };
    case 'ikke_hjemme':
      if (customer.outside && customer.inside) {
        return { result: 'delvist', outside_done: true, inside_done: false, reason: 'ikke_hjemme' };
      }
      if (customer.outside) {
        return { result: 'pudset', outside_done: true, inside_done: false, reason: 'ikke_hjemme' };
      }
      return { result: 'ikke_muligt', outside_done: false, inside_done: false, reason: 'ikke_hjemme' };
    default: // ikke_muligt
      return { result: 'ikke_muligt', outside_done: false, inside_done: false, reason: null };
  }
}

export function routeRouter({ pool, encryption }) {
  const router = Router();
  router.use(requireRole('medarbejder'));

  // Medarbejderens godkendte sedler på en dag med kunderne i rækkefølge.
  async function sheetsFor(workerId, date) {
    const { year, month } = monthOf(date);
    const { rows } = await pool.query(DUE_CUSTOMERS, [year, month, null]);

    // Kun kunder på hendes egne, godkendte sedler på dagen.
    const sheets = new Map();
    for (const c of rows) {
      if (!c.assignment_id || !c.approved_at || c.worker_id !== workerId || c.work_date !== date) continue;
      if (!sheets.has(c.assignment_id)) {
        sheets.set(c.assignment_id, {
          assignment_id: c.assignment_id,
          sheet_id: c.sheet_id,
          name: `${c.town} ${c.sheet_number}`,
          day_order: c.day_order,
          customers: [],
        });
      }
      sheets.get(c.assignment_id).customers.push(c);
    }

    const result = [...sheets.values()].sort((a, b) => a.day_order - b.day_order || a.name.localeCompare(b.name, 'da'));
    for (const sheet of result) {
      sheet.customers.sort((a, b) => a.position - b.position);
      // Kun de felter, telefonen skal bruge. Priser og nøglekode sendes ikke med.
      const list = [];
      for (const c of sheet.customers) {
        list.push({
          id: c.id,
          name: c.name,
          address: c.address,
          postal_code: c.postal_code,
          city: c.city,
          district: c.district,
          notes: c.notes,
          phone: c.phone, // så hun kan ringe, hvis kunden ikke er hjemme
          outside: c.outside,
          inside: c.inside,
          has_key_code: c.has_key_code,
          visit_result: c.visit_result,
        });
      }
      sheet.customers = list;
    }
    return result;
  }

  router.get('/today', async (req, res) => {
    const date = z.iso.date().optional().parse(req.query.date) ?? todayInDenmark();
    const sheets = await sheetsFor(req.session.user.id, date);
    let total = 0;
    let done = 0;
    for (const sheet of sheets) {
      for (const c of sheet.customers) {
        total += 1;
        if (c.visit_result) done += 1;
      }
    }
    res.json({ date, sheets, total, done });
  });

  // Ugen: de næste 14 dage fra i dag. Kun godkendte sedler, og kun hvor hun skal hen, ikke kunderne.
  router.get('/week', async (req, res) => {
    const from = todayInDenmark();
    const end = new Date(`${from}T12:00:00Z`);
    end.setUTCDate(end.getUTCDate() + 13);
    const to = end.toISOString().slice(0, 10);

    const days = new Map();
    for (const ym of monthsBetween(from, to)) {
      const { year, month } = monthOf(ym);
      const { rows } = await pool.query(DUE_CUSTOMERS, [year, month, null]);
      for (const c of rows) {
        if (!c.approved_at || c.worker_id !== req.session.user.id || !c.work_date) continue;
        if (c.work_date < from || c.work_date > to) continue;
        if (!days.has(c.work_date)) days.set(c.work_date, new Map());
        const sheets = days.get(c.work_date);
        if (!sheets.has(c.assignment_id)) {
          sheets.set(c.assignment_id, { name: `${c.town} ${c.sheet_number}`, day_order: c.day_order, customers: 0, visited: 0 });
        }
        const sheet = sheets.get(c.assignment_id);
        sheet.customers += 1;
        if (c.visit_result) sheet.visited += 1;
      }
    }

    const result = [];
    for (const date of [...days.keys()].sort()) {
      const sheets = [...days.get(date).values()].sort((a, b) => a.day_order - b.day_order);
      result.push({ date, sheets });
    }
    res.json({ from, to, days: result });
  });

  // Finder kunden på en af medarbejderens godkendte sedler. Bruges til at tjekke adgang.
  async function findOwnCustomer(workerId, assignmentId, customerId, date = null) {
    const { rows } = await pool.query(
      `SELECT c.id, c.price_outside IS NOT NULL AS outside, c.price_inside IS NOT NULL AS inside,
              c.key_code_enc, c.key_location_enc, a.id AS assignment_id
       FROM sheet_assignments a
       JOIN roll_runs r ON r.id = a.run_id AND r.approved_at IS NOT NULL
       JOIN work_sheet_customers wsc ON wsc.sheet_id = a.sheet_id
       JOIN customers c ON c.id = wsc.customer_id
       WHERE a.worker_id = $1 AND c.id = $3
         AND ($2::int IS NULL OR a.id = $2)
         AND ($4::date IS NULL OR a.work_date = $4)
       LIMIT 1`,
      [workerId, assignmentId, customerId, date],
    );
    return rows[0];
  }

  // Nøglekoden: kun for kunder på medarbejderens egne sedler i dag, og hver visning logges.
  router.get('/customers/:id/key-code', async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const today = todayInDenmark();
    const customer = await findOwnCustomer(req.session.user.id, null, id, today);
    if (!customer) return res.status(404).json({ error: 'Kunden står ikke på dine sedler i dag.' });

    await pool.query('INSERT INTO key_code_views (user_id, customer_id) VALUES ($1, $2)', [req.session.user.id, id]);
    res.set('Cache-Control', 'no-store');
    res.json({
      keyCode: encryption.decrypt(customer.key_code_enc),
      keyLocation: encryption.decrypt(customer.key_location_enc),
    });
  });

  router.post('/visits', async (req, res) => {
    const body = visitSchema.parse(req.body);
    if (body.action === 'ikke_muligt' && !body.reason) {
      return res.status(400).json({ error: 'Vælg en grund.', fields: [{ field: 'reason' }] });
    }
    if (body.reason === 'andet' && !body.reason_text) {
      return res.status(400).json({ error: 'Skriv kort, hvad der skete.', fields: [{ field: 'reason_text' }] });
    }

    const customer = await findOwnCustomer(req.session.user.id, body.assignment_id, body.customer_id);
    if (!customer) return res.status(404).json({ error: 'Kunden står ikke på dine sedler.' });

    const outcome = visitOutcome(body.action, customer);
    const reason = body.action === 'ikke_muligt' ? body.reason : outcome.reason;
    // Er kunden allerede registreret, overskrives det, så medarbejderen kan rette en fejl bagefter.
    await pool.query(
      `INSERT INTO visits (assignment_id, customer_id, result, outside_done, inside_done, reason, reason_text, recorded_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (assignment_id, customer_id) DO UPDATE SET
         result = EXCLUDED.result, outside_done = EXCLUDED.outside_done, inside_done = EXCLUDED.inside_done,
         reason = EXCLUDED.reason, reason_text = EXCLUDED.reason_text,
         recorded_by = EXCLUDED.recorded_by, recorded_at = now()`,
      [
        body.assignment_id, body.customer_id, outcome.result, outcome.outside_done, outcome.inside_done,
        // Noten til chefen gemmes ved "ikke muligt". Ved "andet" er den krævet, ellers valgfri.
        reason, body.action === 'ikke_muligt' ? body.reason_text || null : null, req.session.user.id,
      ],
    );
    res.status(201).json({ visit: { ...outcome, reason } });
  });

  router.delete('/visits/:assignmentId/:customerId', async (req, res) => {
    const assignmentId = idSchema.parse(req.params.assignmentId);
    const customerId = idSchema.parse(req.params.customerId);
    const customer = await findOwnCustomer(req.session.user.id, assignmentId, customerId);
    if (!customer) return res.status(404).json({ error: 'Kunden står ikke på dine sedler.' });
    await pool.query('DELETE FROM visits WHERE assignment_id = $1 AND customer_id = $2', [assignmentId, customerId]);
    res.status(204).end();
  });

  return router;
}
