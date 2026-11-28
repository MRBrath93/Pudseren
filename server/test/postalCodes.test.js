// Opslag af postby. Dataforsyningen erstattes af en falsk fetch, så testen ikke kræver internet.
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
  let calls;

  beforeAll(async () => {
    pool = createPool(databaseUrl);
    await migrate(pool);
  });

  afterAll(async () => {
    await pool?.end();
  });

  beforeEach(async () => {
    calls = 0;
    const fetchImpl = async (url) => {
      calls += 1;
      if (url.endsWith('/9330')) return new Response(JSON.stringify({ nr: '9330', navn: 'Dronninglund' }));
      return new Response('{}', { status: 404 });
    };
    app = createApp({ pool, config, loginLimit: 1000, codeLimit: 1000, pruneSessions: false, fetchImpl });
    await pool.query('TRUNCATE users, "session" RESTART IDENTITY CASCADE');
    const chef = await createUser(pool, { name: 'Chef', email: 'chef@test.dk', role: 'chef', twoFactor: true });
    agent = await loginAs(app, chef);
  });

  it('slår postbyen op og husker den', async () => {
    const res = await agent.get('/api/postal-codes/9330').expect(200);
    expect(res.body.city).toBe('Dronninglund');
    await agent.get('/api/postal-codes/9330').expect(200);
    expect(calls).toBe(1);
  });

  it('svarer 404 for et postnummer, der ikke findes', async () => {
    await agent.get('/api/postal-codes/0000').expect(404);
  });

  it('afviser andet end fire cifre', async () => {
    await agent.get('/api/postal-codes/93a0').expect(400);
  });
});
