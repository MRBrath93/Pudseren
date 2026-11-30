// Opslag af postby i listen, der ligger i appen.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createPool } from '../src/db.js';
import { migrate } from '../scripts/migrate.js';
import { createUser, loginAs, testConfig as config } from './helpers.js';

const databaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)('postnumre', () => {
  let pool;
  let app;
  let agent;

  beforeAll(async () => {
    pool = createPool(databaseUrl);
    await migrate(pool);
  });

  afterAll(async () => {
    await pool?.end();
  });

  beforeEach(async () => {
    app = createApp({ pool, config, loginLimit: 1000, codeLimit: 1000, pruneSessions: false });
    await pool.query('TRUNCATE users, "session" RESTART IDENTITY CASCADE');
    const chef = await createUser(pool, { name: 'Chef', email: 'chef@test.dk', role: 'chef', twoFactor: true });
    agent = await loginAs(app, chef);
  });

  it('slår postbyen op', async () => {
    for (const [code, city] of [['9330', 'Dronninglund'], ['9320', 'Hjallerup'], ['9340', 'Asaa'], ['1050', 'København K']]) {
      const res = await agent.get(`/api/postal-codes/${code}`).expect(200);
      expect(res.body.city).toBe(city);
    }
  });

  it('svarer 404 for et postnummer, der ikke findes', async () => {
    await agent.get('/api/postal-codes/0000').expect(404);
  });

  it('afviser andet end fire cifre', async () => {
    await agent.get('/api/postal-codes/93a0').expect(400);
  });
});
