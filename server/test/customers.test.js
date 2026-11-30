// Integrationstest af kunderegistret mod testdatabasen.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createPool } from '../src/db.js';
import { migrate } from '../scripts/migrate.js';
import { createUser, loginAs, testConfig as config } from './helpers.js';

const databaseUrl = process.env.TEST_DATABASE_URL;

const customer = {
  name: 'Testkunde',
  address: 'Testvej 1',
  postal_code: '9330',
  city: 'Dronninglund',
  district: 'Flauenskjold',
  roll: 4,
  months: [3, 6, 11],
  price_outside: 350,
  price_inside: null,
  key_code: '4719',
  key_location: 'Under urtepotten ved bagdøren',
};

describe.skipIf(!databaseUrl)('kunder', () => {
  let pool;
  let app;
  let chef;
  let worker;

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
    chef = await createUser(pool, { name: 'Chef', email: 'chef@test.dk', role: 'chef', twoFactor: true });
    worker = await createUser(pool, { name: 'Lars', email: 'lars@test.dk', role: 'medarbejder' });
  });

  it('kræver login', async () => {
    await request(app).get('/api/customers').expect(401);
  });

  it('er kun for chefen', async () => {
    const agent = await loginAs(app, worker);
    await agent.get('/api/customers').expect(403);
  });

  it('opretter en kunde med felterne fra papkortet', async () => {
    const agent = await loginAs(app, chef);
    const res = await agent.post('/api/customers').send(customer).expect(201);
    expect(res.body.customer).toMatchObject({
      name: 'Testkunde',
      district: 'Flauenskjold',
      roll: 4,
      months: [3, 6, 11],
      price_outside: 350,
      price_inside: null,
      has_key_code: true,
      has_key_location: true,
      missing_info: false,
    });
  });

  it('gemmer hver måned én gang og i rækkefølge', async () => {
    const agent = await loginAs(app, chef);
    const res = await agent.post('/api/customers').send({ ...customer, months: [11, 3, 3] }).expect(201);
    expect(res.body.customer.months).toEqual([3, 11]);
  });

  it('kan gemme et halvt udfyldt kort og viser det under "mangler oplysninger"', async () => {
    const agent = await loginAs(app, chef);
    await agent.post('/api/customers').send(customer).expect(201);
    await agent.post('/api/customers').send({ ...customer, name: 'Uden rul', roll: null }).expect(201);
    await agent.post('/api/customers').send({ ...customer, name: 'Uden måneder', months: [] }).expect(201);
    await agent.post('/api/customers').send({ ...customer, name: 'Uden pris', price_outside: null }).expect(201);

    const res = await agent.get('/api/customers?missing=1').expect(200);
    const names = res.body.customers.map((c) => c.name);
    expect(names).toEqual(['Uden måneder', 'Uden pris', 'Uden rul']);
  });

  it('filtrerer på rul', async () => {
    const agent = await loginAs(app, chef);
    await agent.post('/api/customers').send(customer).expect(201);
    await agent.post('/api/customers').send({ ...customer, name: 'I 2. rul', roll: 2 }).expect(201);
    const res = await agent.get('/api/customers?roll=2').expect(200);
    expect(res.body.customers.map((c) => c.name)).toEqual(['I 2. rul']);
  });

  it('gemmer nøglekoden krypteret og sender den aldrig med i listen', async () => {
    const agent = await loginAs(app, chef);
    await agent.post('/api/customers').send(customer).expect(201);

    const { rows } = await pool.query('SELECT key_code_enc, key_location_enc FROM customers');
    expect(rows[0].key_code_enc).not.toContain('4719');
    expect(rows[0].key_location_enc).not.toContain('urtepotten');

    const list = await agent.get('/api/customers').expect(200);
    expect(JSON.stringify(list.body)).not.toContain('4719');
    expect(JSON.stringify(list.body)).not.toContain('urtepotten');
    expect(JSON.stringify(list.body)).not.toContain('key_code_enc');
  });

  it('viser nøglekoden for sig, uden cache, og logger hvem der så den', async () => {
    const agent = await loginAs(app, chef);
    const { body } = await agent.post('/api/customers').send(customer).expect(201);

    const res = await agent.get(`/api/customers/${body.customer.id}/key-code`).expect(200);
    expect(res.body.keyCode).toBe('4719');
    expect(res.body.keyLocation).toBe('Under urtepotten ved bagdøren');
    expect(res.headers['cache-control']).toBe('no-store');

    const log = await pool.query('SELECT user_id, customer_id FROM key_code_views');
    expect(log.rows).toEqual([{ user_id: chef.id, customer_id: body.customer.id }]);
  });

  it('afviser ugyldige oplysninger og fortæller hvilket felt', async () => {
    const agent = await loginAs(app, chef);
    const res = await agent.post('/api/customers').send({ ...customer, postal_code: '60' }).expect(400);
    expect(res.body.fields[0].field).toBe('postal_code');
  });

  it('søger på navn, adresse og bystednavn', async () => {
    const agent = await loginAs(app, chef);
    await agent.post('/api/customers').send({ ...customer, name: 'Birgit Lauridsen', address: 'Ærøvej 14' });
    await agent.post('/api/customers').send({ ...customer, name: 'Jens Kragh', address: 'Gudenåvej 3' });

    const byName = await agent.get('/api/customers?search=birgit').expect(200);
    expect(byName.body.customers).toHaveLength(1);
    const byAddress = await agent.get('/api/customers?search=gudenå').expect(200);
    expect(byAddress.body.customers[0].name).toBe('Jens Kragh');
    const byDistrict = await agent.get('/api/customers?search=flauen').expect(200);
    expect(byDistrict.body.customers).toHaveLength(2);
  });

  it('retter en kunde og beholder nøglekoden', async () => {
    const agent = await loginAs(app, chef);
    const { body } = await agent.post('/api/customers').send(customer).expect(201);
    const { key_code, key_location, ...withoutKeyCode } = customer;
    const res = await agent.put(`/api/customers/${body.customer.id}`).send({ ...withoutKeyCode, roll: 2 }).expect(200);
    expect(res.body.customer.roll).toBe(2);
    expect(res.body.customer.name).toBe('Testkunde');
    expect(res.body.customer.has_key_code).toBe(true);
  });

  it('kan fjerne nøglekoden', async () => {
    const agent = await loginAs(app, chef);
    const { body } = await agent.post('/api/customers').send(customer).expect(201);
    const res = await agent.put(`/api/customers/${body.customer.id}/key-code`).send({ key_code: '' }).expect(200);
    expect(res.body.customer.has_key_code).toBe(false);
    expect(res.body.customer.has_key_location).toBe(false);
  });

  it('sletter kunden, men beholder loggen over, hvem der har set nøglekoden', async () => {
    const agent = await loginAs(app, chef);
    const { body } = await agent.post('/api/customers').send(customer).expect(201);
    await agent.get(`/api/customers/${body.customer.id}/key-code`).expect(200);
    await agent.delete(`/api/customers/${body.customer.id}`).expect(204);

    const left = await pool.query('SELECT (SELECT count(*) FROM customers) AS c, (SELECT count(*) FROM key_code_views) AS v');
    expect(left.rows[0]).toEqual({ c: '0', v: '1' });
  });

  it('svarer 404 for en kunde, der ikke findes', async () => {
    const agent = await loginAs(app, chef);
    await agent.get('/api/customers/9999').expect(404);
  });
});
