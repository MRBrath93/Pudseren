// Demobrugeren: kan det samme som chefen, men logger ind uden to-faktor.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createPool } from '../src/db.js';
import { migrate } from '../scripts/migrate.js';
import { createUser, loginAs, testConfig as config } from './helpers.js';

const databaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)('demobruger', () => {
  let pool;
  let app;
  let demo;
  let customerId;

  beforeAll(async () => {
    pool = createPool(databaseUrl);
    await migrate(pool);
    app = createApp({ pool, config, loginLimit: 1000, codeLimit: 1000, pruneSessions: false });
  });

  afterAll(async () => {
    await pool?.end();
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE users, customers, "session" RESTART IDENTITY CASCADE');
    const chef = await createUser(pool, { name: 'Chef', email: 'chef@test.dk', role: 'chef', twoFactor: true });
    demo = await createUser(pool, { name: 'Demo', email: 'demo@eksempel.dk', role: 'demo' });
    const chefAgent = await loginAs(app, chef);
    const res = await chefAgent.post('/api/customers').send({
      name: 'Testkunde',
      address: 'Testvej 1',
      postal_code: '9330',
      city: 'Dronninglund',
      roll: 4,
      months: [11],
      price_outside: 300,
      key_code: '4719',
    }).expect(201);
    customerId = res.body.customer.id;
  });

  it('logger ind uden to-faktor', async () => {
    const agent = await loginAs(app, demo);
    const res = await agent.get('/api/auth/me').expect(200);
    expect(res.body.user.role).toBe('demo');
  });

  it('kan se kundelisten', async () => {
    const agent = await loginAs(app, demo);
    const res = await agent.get('/api/customers').expect(200);
    expect(res.body.customers).toHaveLength(1);
  });

  it('kan rette og slette kunder', async () => {
    const agent = await loginAs(app, demo);
    await agent.put(`/api/customers/${customerId}`).send({
      name: 'Testkunde',
      address: 'Testvej 1',
      postal_code: '9330',
      city: 'Dronninglund',
      roll: 4,
      months: [11],
      price_outside: 300,
      phone: '10 11 22 33',
    }).expect(200);
    await agent.delete(`/api/customers/${customerId}`).expect(204);
  });

  it('kan se nøglekoder, og visningen logges', async () => {
    const agent = await loginAs(app, demo);
    const res = await agent.get(`/api/customers/${customerId}/key-code`).expect(200);
    expect(res.body.keyCode).toBe('4719');
    const { rows } = await pool.query('SELECT user_id FROM key_code_views');
    expect(rows).toEqual([{ user_id: demo.id }]);
  });
});
