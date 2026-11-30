// De opdigtede testkunder til brugertestene.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createPool } from '../src/db.js';
import { migrate } from '../scripts/migrate.js';
import { addTestCustomers, buildTestCustomers, removeTestCustomers } from '../scripts/test-customers.js';
import { createEncryption } from '../src/lib/encryption.js';
import { testConfig } from './helpers.js';

describe('testkunder', () => {
  it('laver 80 kunder med unikke e-mails på @eksempel.dk', () => {
    const customers = buildTestCustomers();
    expect(customers).toHaveLength(80);
    expect(new Set(customers.map((c) => c.email)).size).toBe(80);
    expect(customers.every((c) => c.email.endsWith('@eksempel.dk'))).toBe(true);
    expect(customers.every((c) => c.phone.startsWith('10 '))).toBe(true);
    // 85 % pudses hver måned, ligesom hos firmaet i dag.
    expect(customers.filter((c) => c.months.length === 12)).toHaveLength(68);
  });
});

const databaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)('testkunder i databasen', () => {
  let pool;
  const encryption = createEncryption(testConfig.encryptionKey);

  beforeAll(async () => {
    pool = createPool(databaseUrl);
    await migrate(pool);
  });

  afterAll(async () => {
    await pool?.end();
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE users, customers, work_sheets RESTART IDENTITY CASCADE');
  });

  it('tilføjer kunderne uden at røre rigtige kunder og fjerner kun testkunderne', async () => {
    await pool.query("INSERT INTO customers (name, address, postal_code, city, email) VALUES ('Rigtig', 'Vej 1', '9330', 'Dronninglund', 'rigtig@kunde.dk')");
    expect(await addTestCustomers(pool, encryption)).toBe(80);
    await expect(addTestCustomers(pool, encryption)).rejects.toThrow('findes allerede');

    expect(await removeTestCustomers(pool)).toBe(80);
    const { rows } = await pool.query('SELECT name FROM customers');
    expect(rows).toEqual([{ name: 'Rigtig' }]);
  });
});
