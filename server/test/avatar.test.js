// Profilbilleder: brugeren kan skifte og fjerne sit eget billede, og kun chefen kan se medarbejdernes.
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createPool } from '../src/db.js';
import { migrate } from '../scripts/migrate.js';
import { createUser, loginAs, testConfig as config } from './helpers.js';

const databaseUrl = process.env.TEST_DATABASE_URL;

// Et "billede", der starter som en JPEG-fil. Serveren tjekker kun filens første bytes.
function jpeg(size = 200) {
  const bytes = Buffer.alloc(size);
  bytes.set([0xff, 0xd8, 0xff, 0xe0]);
  return `data:image/jpeg;base64,${bytes.toString('base64')}`;
}

describe.skipIf(!databaseUrl)('profilbilleder', () => {
  let pool;
  let app;
  let chef;
  let worker;
  let other;

  beforeAll(async () => {
    pool = createPool(databaseUrl);
    await migrate(pool);
    app = createApp({ pool, config, loginLimit: 1000, codeLimit: 1000, pruneSessions: false });
  });

  afterAll(async () => {
    await pool?.end();
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE users, "session" RESTART IDENTITY CASCADE');
    chef = await createUser(pool, { name: 'Chef', email: 'chef@test.dk', role: 'chef', twoFactor: true });
    worker = await createUser(pool, { name: 'Medarbejder', email: 'm1@test.dk', role: 'medarbejder' });
    other = await createUser(pool, { name: 'Anden', email: 'm2@test.dk', role: 'medarbejder' });
  });

  it('gemmer billedet og viser det på brugeren', async () => {
    const agent = await loginAs(app, worker);
    const res = await agent.put('/api/avatar').send({ image: jpeg() }).expect(200);
    expect(res.body.avatar).toBeTruthy();

    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.user.avatar).toBe(res.body.avatar);

    const image = await agent.get(`/api/avatar/${worker.id}`).expect(200);
    expect(image.headers['content-type']).toBe('image/jpeg');
    expect(image.headers['cache-control']).toContain('private');
  });

  it('afviser en fil, der ikke er et billede', async () => {
    const agent = await loginAs(app, worker);
    const text = Buffer.from('<script>alert(1)</script>').toString('base64');
    await agent.put('/api/avatar').send({ image: `data:image/png;base64,${text}` }).expect(400);
  });

  it('afviser et billede over 60 kB', async () => {
    const agent = await loginAs(app, worker);
    await agent.put('/api/avatar').send({ image: jpeg(61000) }).expect(400);
  });

  it('viser ikke en anden medarbejders billede, men chefen kan se det', async () => {
    const otherAgent = await loginAs(app, other);
    await otherAgent.put('/api/avatar').send({ image: jpeg() }).expect(200);

    const agent = await loginAs(app, worker);
    await agent.get(`/api/avatar/${other.id}`).expect(404);

    const chefAgent = await loginAs(app, chef);
    await chefAgent.get(`/api/avatar/${other.id}`).expect(200);
  });

  it('fjerner billedet igen', async () => {
    const agent = await loginAs(app, worker);
    await agent.put('/api/avatar').send({ image: jpeg() }).expect(200);
    await agent.delete('/api/avatar').expect(204);
    await agent.get(`/api/avatar/${worker.id}`).expect(404);
    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.user.avatar).toBeNull();
  });

  it('kræver login', async () => {
    await request(app).get(`/api/avatar/${worker.id}`).expect(401);
  });
});
