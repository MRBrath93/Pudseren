// Hele kæden: chefen samler kunder på en seddel, tildeler medarbejder og dag og godkender rullet.
// Medarbejderen ser sedlen og registrerer besøgene.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createPool } from '../src/db.js';
import { migrate } from '../scripts/migrate.js';
import { todayInDenmark } from '../src/lib/rolls.js';
import { visitOutcome } from '../src/routes/route.js';
import { createUser, loginAs, testConfig as config } from './helpers.js';

const databaseUrl = process.env.TEST_DATABASE_URL;

// Testene bruger dagens dato, så medarbejderens "i dag" passer.
const today = todayInDenmark();
const [year, month] = today.split('-').map(Number);
const period = `year=${year}&month=${month}`;
const monthText = today.slice(0, 7); // fx 2026-11

const base = {
  address: 'Testvej 1',
  postal_code: '9330',
  city: 'Dronninglund',
  roll: 4,
  months: [month],
  price_outside: 300,
};

describe('visitOutcome', () => {
  it('ikke hjemme ved kun ude er stadig pudset', () => {
    expect(visitOutcome('ikke_hjemme', { outside: true, inside: false }).result).toBe('pudset');
  });
  it('ikke hjemme ved ude og inde er delvist', () => {
    expect(visitOutcome('ikke_hjemme', { outside: true, inside: true })).toMatchObject({
      result: 'delvist', outside_done: true, inside_done: false,
    });
  });
  it('ikke hjemme ved kun inde er ikke muligt', () => {
    expect(visitOutcome('ikke_hjemme', { outside: false, inside: true })).toMatchObject({
      result: 'ikke_muligt', reason: 'ikke_hjemme',
    });
  });
});

describe.skipIf(!databaseUrl)('rul og arbejdssedler', () => {
  let pool;
  let app;
  let chef;
  let lars;
  let ids;
  // Chefen logges ind én gang pr. test. To-faktorkoden kan ikke bruges to gange inden for 30 sekunder (replay-beskyttelse).
  let chefAgent;

  beforeAll(async () => {
    pool = createPool(databaseUrl);
    await migrate(pool);
    app = createApp({ pool, config, loginLimit: 1000, codeLimit: 1000, pruneSessions: false });
  });

  afterAll(async () => {
    await pool?.end();
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE users, customers, work_sheets, roll_runs, "session" RESTART IDENTITY CASCADE');
    chef = await createUser(pool, { name: 'Chef', email: 'chef@test.dk', role: 'chef', twoFactor: true });
    lars = await createUser(pool, { name: 'Lars', email: 'lars@test.dk', role: 'medarbejder' });
    chefAgent = await loginAs(app, chef);
    const agent = chefAgent;
    ids = {};
    for (const c of [
      { name: 'Anne', district: 'Flauenskjold', key_code: '4719' },
      { name: 'Bo', district: 'Flauenskjold', price_inside: 200 },
      { name: 'Cecilie', district: 'Flauenskjold', price_outside: null, price_inside: 250 },
      { name: 'Dorte' },
      { name: 'Ikke denne måned', months: [((month % 12) + 1)] },
    ]) {
      const res = await agent.post('/api/customers').send({ ...base, ...c }).expect(201);
      ids[c.name] = res.body.customer.id;
    }
  });

  // Lægger Flauenskjold-kunderne på en seddel og returnerer sedlens id.
  async function makeSheet(agent, names = ['Anne', 'Bo', 'Cecilie']) {
    const res = await agent
      .post('/api/rolls/4/sheets')
      .send({ town: 'Flauenskjold', customer_ids: names.map((n) => ids[n]) })
      .expect(201);
    return res.body.sheet_id;
  }

  it('viser rullet med de kunder, der skal pudses i måneden, og hvad der mangler', async () => {
    const agent = chefAgent;
    const res = await agent.get(`/api/rolls?${period}`).expect(200);
    expect(res.body.rolls).toHaveLength(1);
    expect(res.body.rolls[0]).toMatchObject({ roll: 4, customers: 4, unplaced: 4, status: 'ikke_klar' });
    expect(res.body.rolls[0].problems).toEqual(
      expect.arrayContaining([
        { type: 'uden_seddel', town: 'Flauenskjold', count: 3 },
        { type: 'uden_seddel', town: 'Dronninglund', count: 1 },
      ]),
    );
  });

  it('deler rullet op i postnumre og byer', async () => {
    const agent = chefAgent;
    const res = await agent.get(`/api/rolls/4?${period}`).expect(200);
    const towns = res.body.postal_codes[0].towns.map((t) => t.town).sort();
    expect(res.body.postal_codes[0].postal_code).toBe('9330');
    expect(towns).toEqual(['Dronninglund', 'Flauenskjold']);
  });

  it('opretter en seddel med nummer og rækkefølge', async () => {
    const agent = chefAgent;
    await makeSheet(agent, ['Bo', 'Anne']);
    const res = await agent.get(`/api/rolls/4/towns/Flauenskjold?${period}`).expect(200);
    expect(res.body.sheets[0].name).toBe('Flauenskjold 1');
    expect(res.body.sheets[0].customer_list.map((c) => c.name)).toEqual(['Bo', 'Anne']);
    expect(res.body.unplaced.map((c) => c.name)).toEqual(['Cecilie']);
  });

  it('flytter en kunde, der allerede står på en anden seddel', async () => {
    const agent = chefAgent;
    const first = await makeSheet(agent, ['Anne', 'Bo']);
    const second = await makeSheet(agent, ['Bo']);
    expect(second).not.toBe(first);
    const { rows } = await pool.query('SELECT sheet_id FROM work_sheet_customers WHERE customer_id = $1', [ids.Bo]);
    expect(rows).toEqual([{ sheet_id: second }]);
  });

  it('tager kunden af sedlen, når rullet ændres', async () => {
    const agent = chefAgent;
    await makeSheet(agent, ['Anne']);
    await agent.put(`/api/customers/${ids.Anne}`).send({ ...base, name: 'Anne', district: 'Flauenskjold', roll: 2 }).expect(200);
    const { rowCount } = await pool.query('SELECT 1 FROM work_sheet_customers WHERE customer_id = $1', [ids.Anne]);
    expect(rowCount).toBe(0);
  });

  it('springer en kunde over i måneden og kan fortryde det', async () => {
    const agent = chefAgent;
    await agent.post(`/api/rolls/4/skips?${period}`).send({ customer_id: ids.Anne }).expect(204);
    let town = await agent.get(`/api/rolls/4/towns/Flauenskjold?${period}`).expect(200);
    expect(town.body.unplaced.map((c) => c.name)).not.toContain('Anne');
    expect(town.body.skipped.map((c) => c.name)).toEqual(['Anne']);
    const rolls = await agent.get(`/api/rolls?${period}`).expect(200);
    expect(rolls.body.rolls[0].customers).toBe(3);

    await agent.delete(`/api/rolls/4/skips/${ids.Anne}?${period}`).expect(204);
    town = await agent.get(`/api/rolls/4/towns/Flauenskjold?${period}`).expect(200);
    expect(town.body.skipped).toEqual([]);
    expect(town.body.unplaced.map((c) => c.name)).toContain('Anne');
  });

  it('flytter hele byen med sedler til et andet rul', async () => {
    const agent = chefAgent;
    await makeSheet(agent, ['Anne', 'Bo']);
    const res = await agent.post('/api/rolls/4/towns/Flauenskjold/move').send({ to_roll: 2 }).expect(200);
    expect(res.body.moved).toBe(3);

    const { rows } = await pool.query("SELECT roll, number FROM work_sheets WHERE district = 'Flauenskjold'");
    expect(rows).toEqual([{ roll: 2, number: 1 }]);
    const town = await agent.get(`/api/rolls/2/towns/Flauenskjold?${period}`).expect(200);
    expect(town.body.sheets[0].customer_list.map((c) => c.name)).toEqual(['Anne', 'Bo']);
    expect(town.body.unplaced.map((c) => c.name)).toEqual(['Cecilie']);
    const dorte = await pool.query('SELECT roll FROM customers WHERE id = $1', [ids.Dorte]);
    expect(dorte.rows[0].roll).toBe(4);
  });

  it('viser sedler uden medarbejder og dag under Ikke tildelt i ugen', async () => {
    const agent = chefAgent;
    await makeSheet(agent);
    const res = await agent.get(`/api/rolls/week?from=${year}-${String(month).padStart(2, '0')}-01`).expect(200);
    expect(res.body.unassigned.map((s) => s.name)).toEqual(['Flauenskjold 1']);
    expect(res.body.unassigned[0].suggested_worker_id).toBeNull();
  });

  it('foreslår medarbejderen fra sidste gang på en seddel, der ikke er tildelt', async () => {
    const agent = chefAgent;
    const sheetId = await makeSheet(agent);
    await pool.query('UPDATE work_sheets SET default_worker_id = $1 WHERE id = $2', [lars.id, sheetId]);
    const res = await agent.get(`/api/rolls/week?from=${year}-${String(month).padStart(2, '0')}-01`).expect(200);
    expect(res.body.unassigned[0].suggested_worker_id).toBe(lars.id);
  });

  it('afviser kunder fra en anden by', async () => {
    const agent = chefAgent;
    await agent.post('/api/rolls/4/sheets').send({ town: 'Flauenskjold', customer_ids: [ids.Dorte] }).expect(400);
  });

  it('ændrer rækkefølgen', async () => {
    const agent = chefAgent;
    const sheetId = await makeSheet(agent);
    await agent.put(`/api/rolls/sheets/${sheetId}/order`).send({ customer_ids: [ids.Cecilie, ids.Anne, ids.Bo] }).expect(204);
    // En kunde, der ikke står på sedlen, afvises. Det samme gør en kunde, der står to gange.
    await agent.put(`/api/rolls/sheets/${sheetId}/order`).send({ customer_ids: [ids.Dorte] }).expect(400);
    await agent.put(`/api/rolls/sheets/${sheetId}/order`).send({ customer_ids: [ids.Anne, ids.Anne] }).expect(400);
    const res = await agent.get(`/api/rolls/4/towns/Flauenskjold?${period}`).expect(200);
    expect(res.body.sheets[0].customer_list.map((c) => c.name)).toEqual(['Cecilie', 'Anne', 'Bo']);
  });

  it('flytter kun de viste kunder, når en kunde på sedlen ikke skal pudses i måneden', async () => {
    const agent = chefAgent;
    const sheetId = await makeSheet(agent); // Anne, Bo, Cecilie
    // Bo pudses ikke i denne måned, så chefen ser kun Anne og Cecilie og bytter om på dem.
    await pool.query("UPDATE customers SET months = array_remove(months, $1) WHERE id = $2", [month, ids.Bo]);
    await agent.put(`/api/rolls/sheets/${sheetId}/order`).send({ customer_ids: [ids.Cecilie, ids.Anne] }).expect(204);
    const { rows } = await pool.query(
      'SELECT customer_id FROM work_sheet_customers WHERE sheet_id = $1 ORDER BY position',
      [sheetId],
    );
    expect(rows.map((r) => r.customer_id)).toEqual([ids.Cecilie, ids.Bo, ids.Anne]);
  });

  it('kan ikke godkende, før alle kunder er på en seddel med medarbejder og dag', async () => {
    const agent = chefAgent;
    const sheetId = await makeSheet(agent);
    const res = await agent.post(`/api/rolls/4/approve?${period}`).send({}).expect(409);
    expect(res.body.problems.map((p) => p.type).sort()).toEqual(['mangler_tildeling', 'uden_seddel']);
    expect(sheetId).toBeGreaterThan(0);
  });

  it('giver 4. rul datoer fra den 24. til den sidste dag i måneden', async () => {
    const res = await chefAgent.get(`/api/rolls?${period}`).expect(200);
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    expect(res.body.rolls[0]).toMatchObject({ from: `${monthText}-24`, to: `${monthText}-${lastDay}` });
  });

  it('afviser en dag uden for måneden', async () => {
    const agent = chefAgent;
    const sheetId = await makeSheet(agent);
    await agent
      .put(`/api/rolls/4/sheets/${sheetId}/assignment?${period}`)
      .send({ worker_id: lars.id, work_date: `${year + 1}-01-01` })
      .expect(400);
  });

  describe('når rullet er godkendt', () => {
    let assignmentId;

    beforeEach(async () => {
      const agent = chefAgent;
      const sheetId = await makeSheet(agent);
      const dorte = await agent.post('/api/rolls/4/sheets').send({ town: 'Dronninglund', customer_ids: [ids.Dorte] }).expect(201);
      for (const id of [sheetId, dorte.body.sheet_id]) {
        await agent
          .put(`/api/rolls/4/sheets/${id}/assignment?${period}`)
          .send({ worker_id: lars.id, work_date: today, day_order: id === sheetId ? 1 : 2 })
          .expect(204);
      }
      await agent.post(`/api/rolls/4/approve?${period}`).send({}).expect(204);
      const { rows } = await pool.query('SELECT id FROM sheet_assignments WHERE sheet_id = $1', [sheetId]);
      assignmentId = rows[0].id;
    });

    it('viser ugen med sedlerne og kan ændre rækkefølgen på en dag', async () => {
      const agent = chefAgent;
      // Flyt begge sedler til den første mandag i måneden, så testen ikke afhænger af ugedagen i dag.
      const d = new Date(Date.UTC(year, month - 1, 1, 12));
      while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
      const monday = d.toISOString().slice(0, 10);
      await pool.query('UPDATE sheet_assignments SET work_date = $1', [monday]);

      const res = await agent.get(`/api/rolls/week?from=${monday}`).expect(200);
      expect(res.body.days).toHaveLength(5);
      expect(res.body.sheets.map((s) => s.name)).toEqual(['Flauenskjold 1', 'Dronninglund 1']);
      expect(res.body.unassigned).toEqual([]);

      const ids = res.body.sheets.map((s) => s.assignment_id).reverse();
      await agent.put(`/api/rolls/days/${monday}/order`).send({ assignment_ids: ids }).expect(204);
      const after = await agent.get(`/api/rolls/week?from=${monday}`).expect(200);
      expect(after.body.sheets.map((s) => s.name)).toEqual(['Dronninglund 1', 'Flauenskjold 1']);
    });

    it('viser rullet som godkendt og husker medarbejderen til næste gang', async () => {
      const agent = chefAgent;
      const res = await agent.get(`/api/rolls?${period}`).expect(200);
      expect(res.body.rolls[0].status).toBe('godkendt');
      const { rows } = await pool.query('SELECT DISTINCT default_worker_id FROM work_sheets');
      expect(rows).toEqual([{ default_worker_id: lars.id }]);
    });

    it('medarbejderen ser dagens sedler i chefens rækkefølge', async () => {
      const agent = await loginAs(app, lars);
      const res = await agent.get('/api/route/today').expect(200);
      expect(res.body.sheets.map((s) => s.name)).toEqual(['Flauenskjold 1', 'Dronninglund 1']);
      expect(res.body.sheets[0].customers.map((c) => c.name)).toEqual(['Anne', 'Bo', 'Cecilie']);
      expect(res.body.total).toBe(4);
      expect(JSON.stringify(res.body)).not.toContain('300');
    });

    it('medarbejderen ser sine kommende sedler i ugen', async () => {
      const agent = await loginAs(app, lars);
      const res = await agent.get('/api/route/week').expect(200);
      expect(res.body.days).toEqual([
        {
          date: today,
          sheets: [
            { name: 'Flauenskjold 1', day_order: 1, customers: 3, visited: 0 },
            { name: 'Dronninglund 1', day_order: 2, customers: 1, visited: 0 },
          ],
        },
      ]);
    });

    it('chefen kan ikke bruge medarbejderens side, og medarbejderen ikke chefens', async () => {
      await chefAgent.get('/api/route/today').expect(403);
      const larsAgent = await loginAs(app, lars);
      await larsAgent.get(`/api/rolls?${period}`).expect(403);
    });

    it('registrerer pudset, ikke hjemme og ikke muligt', async () => {
      const agent = await loginAs(app, lars);
      await agent.post('/api/route/visits').send({ assignment_id: assignmentId, customer_id: ids.Anne, action: 'pudset' }).expect(201);
      const bo = await agent.post('/api/route/visits').send({ assignment_id: assignmentId, customer_id: ids.Bo, action: 'ikke_hjemme' }).expect(201);
      expect(bo.body.visit.result).toBe('delvist');
      await agent.post('/api/route/visits').send({ assignment_id: assignmentId, customer_id: ids.Cecilie, action: 'ikke_muligt' }).expect(400);
      await agent
        .post('/api/route/visits')
        .send({ assignment_id: assignmentId, customer_id: ids.Cecilie, action: 'ikke_muligt', reason: 'ingen_adgang', reason_text: 'Låst port' })
        .expect(201);

      // Noten til chefen gemmes også ved "ingen adgang", hvor den er valgfri.
      const { rows } = await pool.query('SELECT reason, reason_text FROM visits WHERE customer_id = $1', [ids.Cecilie]);
      expect(rows[0]).toEqual({ reason: 'ingen_adgang', reason_text: 'Låst port' });

      const res = await agent.get('/api/route/today').expect(200);
      expect(res.body.done).toBe(3);
      expect(res.body.sheets[0].customers.map((c) => c.visit_result)).toEqual(['pudset', 'delvist', 'ikke_muligt']);
    });

    it('kan fortryde en registrering', async () => {
      const agent = await loginAs(app, lars);
      await agent.post('/api/route/visits').send({ assignment_id: assignmentId, customer_id: ids.Anne, action: 'pudset' }).expect(201);
      await agent.delete(`/api/route/visits/${assignmentId}/${ids.Anne}`).expect(204);
      const res = await agent.get('/api/route/today').expect(200);
      expect(res.body.done).toBe(0);
    });

    it('viser nøglekoden for kunder på egne sedler og logger det', async () => {
      const agent = await loginAs(app, lars);
      const res = await agent.get(`/api/route/customers/${ids.Anne}/key-code`).expect(200);
      expect(res.body.keyCode).toBe('4719');
      const { rows } = await pool.query('SELECT user_id FROM key_code_views');
      expect(rows).toEqual([{ user_id: lars.id }]);
    });

    it('viser ikke nøglekoden for kunder på andres sedler', async () => {
      const other = await createUser(pool, { name: 'Camilla', email: 'camilla@test.dk', role: 'medarbejder' });
      const agent = await loginAs(app, other);
      await agent.get(`/api/route/customers/${ids.Anne}/key-code`).expect(404);
      await agent.post('/api/route/visits').send({ assignment_id: assignmentId, customer_id: ids.Anne, action: 'pudset' }).expect(404);
    });
  });

  it('medarbejderen ser intet, før rullet er godkendt', async () => {
    const agent = chefAgent;
    const sheetId = await makeSheet(agent);
    await agent.put(`/api/rolls/4/sheets/${sheetId}/assignment?${period}`).send({ worker_id: lars.id, work_date: today }).expect(204);
    const larsAgent = await loginAs(app, lars);
    const res = await larsAgent.get('/api/route/today').expect(200);
    expect(res.body.sheets).toEqual([]);
  });

  it('demobrugeren kan se rullene, men ikke oprette sedler', async () => {
    const demo = await createUser(pool, { name: 'Demo', email: 'demo@eksempel.dk', role: 'demo' });
    const agent = await loginAs(app, demo);
    await agent.get(`/api/rolls?${period}`).expect(200);
    await agent.post('/api/rolls/4/sheets').send({ town: 'Flauenskjold', customer_ids: [ids.Anne] }).expect(403);
  });
});
