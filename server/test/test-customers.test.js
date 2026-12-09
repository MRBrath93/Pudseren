// De opdigtede testkunder til brugertestene.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createPool } from '../src/db.js';
import { migrate } from '../scripts/migrate.js';
import { addTestCustomers, buildTestCustomers, removeTestCustomers } from '../scripts/test-customers.js';
import { createEncryption } from '../src/lib/encryption.js';
import { testConfig } from './helpers.js';

describe('testkunder', () => {
  it('laver 250 kunder med unikke e-mails og adresser på @eksempel.dk', () => {
    const customers = buildTestCustomers();
    expect(customers).toHaveLength(250);
    expect(new Set(customers.map((c) => c.email)).size).toBe(250);
    expect(new Set(customers.map((c) => `${c.address} ${c.district ?? c.city}`)).size).toBe(250);
    expect(customers.every((c) => c.email.endsWith('@eksempel.dk'))).toBe(true);
    expect(customers.every((c) => c.phone.startsWith('10 '))).toBe(true);
    // 85 % pudses hver måned, ligesom hos firmaet i dag.
    expect(customers.filter((c) => c.months.length === 12)).toHaveLength(214);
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
    expect(await addTestCustomers(pool, encryption)).toBe(250);
    await expect(addTestCustomers(pool, encryption)).rejects.toThrow('findes allerede');

    // Byerne ligger på 36 sedler med højst 7 kunder, og Flauenskjold er ikke sorteret.
    const sheets = await pool.query(
      `SELECT ws.id, count(*)::int AS n FROM work_sheets ws
       JOIN work_sheet_customers w ON w.sheet_id = ws.id GROUP BY 1`,
    );
    expect(sheets.rows).toHaveLength(36);
    expect(Math.max(...sheets.rows.map((r) => r.n))).toBeLessThanOrEqual(7);
    const flauenskjold = await pool.query(
      "SELECT count(*)::int AS n FROM work_sheet_customers w JOIN customers c ON c.id = w.customer_id WHERE c.district = 'Flauenskjold'",
    );
    expect(flauenskjold.rows[0].n).toBe(0);

    expect(await removeTestCustomers(pool)).toBe(250);
    const left = await pool.query('SELECT count(*)::int AS n FROM work_sheets');
    expect(left.rows[0].n).toBe(0);
    const { rows } = await pool.query('SELECT name FROM customers');
    expect(rows).toEqual([{ name: 'Rigtig' }]);
    // 250 kunder med krypterede nøglekoder tager et stykke tid, så testen får mere end standardens 5 sekunder.
  }, 60000);
});
