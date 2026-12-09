// Kunde-delen af serveren: chefens kundekartotek, altså papkortene. Kun chefen og demobrugeren kan bruge den.
//
// Det kan chefens sider spørge om:
//   GET    /                Kundelisten, evt. med søgning, filter på rul eller "mangler oplysninger".
//   GET    /:id             Én kunde.
//   GET    /:id/key-code    Vis kundens nøglekode og hvor nøglen ligger. Hver visning logges.
//   POST   /                Opret en kunde.
//   PUT    /:id             Ret en kunde. Formularen sender altid hele kunden.
//   PUT    /:id/key-code    Gem eller fjern kundens nøglekode og hvor nøglen ligger.
//   DELETE /:id             Slet en kunde.
// Alle ændringer skrives i loggen customer_changes: hvem, hvad, hvornår og hvilke felter.
// Selve værdierne gemmes ikke i loggen, så loggen ikke bliver en ekstra kopi af kunderne.
import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../middleware/auth.js';

// ════════ Regler for kundedata ════════
// Tjekkes, før noget gemmes. Er et felt forkert, afviser serveren og fortæller, hvilket felt det er (se app.js).
const customerSchema = z.object({
  name: z.string().trim().min(1).max(200),
  address: z.string().trim().min(1).max(200),
  postal_code: z.string().trim().regex(/^\d{4}$/, 'Postnummer skal være 4 cifre.'),
  city: z.string().trim().min(1).max(100),
  phone: z.string().trim().max(30).optional(),
  // Enten tom eller en gyldig e-mail.
  email: z.union([z.literal(''), z.string().trim().max(200).pipe(z.email())]).optional(),
  // Bystednavn, fx Flauenskjold. Tomt = kunden bor i selve postbyen.
  district: z.string().trim().max(100).optional(),
  // Rul og måneder kan stå tomme, så chefen kan gemme et halvt udfyldt kort og gøre det færdigt senere.
  // Kunden vises så under "Mangler oplysninger".
  roll: z.coerce.number().int().min(1).max(4).nullable().optional(), // 1., 2., 3. eller 4. rul
  months: z.array(z.coerce.number().int().min(1).max(12)).max(12).optional(),
  // Tomt prisfelt = udføres ikke, ligesom på papkortet.
  price_outside: z.coerce.number().int().min(0).max(100000).nullable().optional(),
  price_inside: z.coerce.number().int().min(0).max(100000).nullable().optional(),
  notes: z.string().trim().max(2000).optional(),
  // Kundens placering på et kort. Bruges ikke i appen endnu.
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  // Nøglekoden kan sendes med ved oprettelse. Bagefter rettes den kun gennem sin egen rute.
  key_code: z.string().trim().max(100).optional(),
  key_location: z.string().trim().max(200).optional(),
});

// Det, der sendes, når chefen gemmer en ny nøglekode.
const keyCodeSchema = z.object({
  key_code: z.string().trim().max(100),
  key_location: z.string().trim().max(200).optional(),
});

// Et id er et positivt heltal, fx 12.
const idSchema = z.coerce.number().int().positive();

// Laver de tjekkede oplysninger om til de værdier, der gemmes. Tomme felter gemmes som null,
// så "intet telefonnummer" altid ser ens ud i databasen.
function toRow(c) {
  return {
    name: c.name,
    address: c.address,
    postal_code: c.postal_code,
    city: c.city,
    phone: c.phone || null,
    email: c.email || null,
    district: c.district || null,
    roll: c.roll ?? null,
    // Hver måned kun én gang og i rækkefølge, så [11, 3, 3] gemmes som {3,11}.
    months: [...new Set(c.months ?? [])].sort((a, b) => a - b),
    price_outside: c.price_outside ?? null,
    price_inside: c.price_inside ?? null,
    notes: c.notes || null,
    lat: c.lat ?? null,
    lng: c.lng ?? null,
  };
}

// En kunde mangler oplysninger, hvis rul, måneder eller begge priser ikke er udfyldt.
// Så dukker kunden aldrig op i et rul, og det skal chefen kunne se (filteret "Mangler oplysninger").
const MISSING_INFO = `(roll IS NULL OR cardinality(months) = 0
                       OR (price_outside IS NULL AND price_inside IS NULL))`;

// De oplysninger, der sendes til chefens sider. Nøglekoden og stedet, hvor nøglen ligger, er ikke med.
// Der står kun, om kunden har dem.
const PUBLIC_COLUMNS = `id, name, address, postal_code, city, district, phone, email,
  roll, months, price_outside, price_inside, notes, lat, lng, sms_opt_out, status,
  key_code_enc IS NOT NULL AS has_key_code,
  key_location_enc IS NOT NULL AS has_key_location,
  ${MISSING_INFO} AS missing_info`;

// Laver ruterne. De findes på /api/customers (se app.js). Kun chefen og demobrugeren kommer igennem.
export function customersRouter({ pool, encryption }) {
  const router = Router();
  router.use(requireRole('chef'));

  // ════════ Hjælpefunktioner ════════

  // Kører flere forespørgsler som én samlet handling: enten lykkes det hele, eller intet bliver gemt.
  // Så kan en kunde aldrig blive ændret, uden at det står i loggen.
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

  // Skriver i loggen, hvem der gjorde hvad ved hvilken kunde. Kun feltnavnene gemmes, aldrig værdierne.
  function logChange(client, userId, customerId, action, fields) {
    return client.query(
      'INSERT INTO customer_changes (user_id, customer_id, action, changed_fields) VALUES ($1, $2, $3, $4)',
      [userId, customerId, action, fields],
    );
  }

  // Én kunde med de oplysninger, der må sendes til browseren (uden nøglekoden).
  async function findCustomer(id) {
    const { rows } = await pool.query(`SELECT ${PUBLIC_COLUMNS} FROM customers WHERE id = $1`, [id]);
    return rows[0];
  }

  // ════════ Se kunder ════════

  // Kundelisten: alle kunder, der ikke er opsagt. Kan filtreres på:
  //   search=   navn, adresse, postby eller bystednavn
  //   roll=4    kun kunder i 4. rul
  //   missing=1 kun kunder, der mangler rul, måneder eller pris
  const listQuerySchema = z.object({
    search: z.string().trim().max(100).default(''),
    roll: z.coerce.number().int().min(1).max(4).optional(),
    missing: z.enum(['0', '1']).default('0'),
  });

  router.get('/', async (req, res) => {
    const q = listQuerySchema.parse(req.query);
    // ILIKE søger uden at skelne mellem store og små bogstaver. % betyder "hvad som helst før eller efter".
    const { rows } = await pool.query(
      `SELECT ${PUBLIC_COLUMNS} FROM customers
       WHERE status <> 'opsagt'
         AND ($1 = '' OR name ILIKE '%' || $1 || '%' OR address ILIKE '%' || $1 || '%'
              OR city ILIKE '%' || $1 || '%' OR district ILIKE '%' || $1 || '%')
         AND ($2::int IS NULL OR roll = $2)
         AND ($3 = '0' OR ${MISSING_INFO})
       ORDER BY name`,
      [q.search, q.roll ?? null, q.missing],
    );
    res.json({ customers: rows });
  });

  // Én kunde.
  router.get('/:id', async (req, res) => {
    const customer = await findCustomer(idSchema.parse(req.params.id));
    if (customer) return res.json({ customer });
    res.status(404).json({ error: 'Kunden findes ikke.' });
  });

  // ════════ Nøglekoden ════════

  // Vis nøglekoden, og hvor nøglen ligger. De hentes for sig, og browseren må ikke gemme dem.
  // Hver visning logges med bruger og tidspunkt.
  router.get('/:id/key-code', async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const { rows } = await pool.query('SELECT key_code_enc, key_location_enc FROM customers WHERE id = $1', [id]);
    if (!rows[0]) return res.status(404).json({ error: 'Kunden findes ikke.' });

    await pool.query('INSERT INTO key_code_views (user_id, customer_id) VALUES ($1, $2)', [req.session.user.id, id]);
    res.set('Cache-Control', 'no-store');
    res.json({
      keyCode: encryption.decrypt(rows[0].key_code_enc),
      keyLocation: encryption.decrypt(rows[0].key_location_enc),
    });
  });

  // Gem eller fjern nøglekoden, og hvor nøglen ligger. Tom tekst fjerner dem.
  // De gemmes krypteret, og ændringen logges.
  router.put('/:id/key-code', async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const { key_code, key_location = '' } = keyCodeSchema.parse(req.body);

    const found = await inTransaction(async (client) => {
      const { rowCount } = await client.query(
        'UPDATE customers SET key_code_enc = $1, key_location_enc = $2, updated_at = now() WHERE id = $3',
        [encryption.encrypt(key_code), encryption.encrypt(key_location), id],
      );
      if (rowCount === 0) return false;
      await logChange(client, req.session.user.id, id, 'ændret', ['key_code', 'key_location']);
      return true;
    });
    if (!found) return res.status(404).json({ error: 'Kunden findes ikke.' });
    res.json({ customer: await findCustomer(id) });
  });

  // ════════ Opret, ret og slet ════════

  // Opret en kunde, og log det.
  router.post('/', async (req, res) => {
    const c = customerSchema.parse(req.body);
    const row = toRow(c);

    const id = await inTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO customers (name, address, postal_code, city, district, phone, email, roll, months,
           price_outside, price_inside, notes, lat, lng, key_code_enc, key_location_enc)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
         RETURNING id`,
        [
          row.name, row.address, row.postal_code, row.city, row.district, row.phone, row.email, row.roll,
          row.months, row.price_outside, row.price_inside, row.notes, row.lat, row.lng,
          encryption.encrypt(c.key_code), encryption.encrypt(c.key_location),
        ],
      );
      await logChange(client, req.session.user.id, rows[0].id, 'oprettet', []);
      return rows[0].id;
    });
    res.status(201).json({ customer: await findCustomer(id) });
  });

  // Ret en kunde. Formularen sender hele kunden, så alle felter gemmes på én gang.
  // Nøglekoden rettes ikke her, men i sin egen rute.
  router.put('/:id', async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const row = toRow(customerSchema.parse(req.body));

    const found = await inTransaction(async (client) => {
      // a) Hent kunden, som den ser ud nu. FOR UPDATE gør, at ingen andre kan ændre kunden, før vi er færdige.
      const { rows } = await client.query(`SELECT ${PUBLIC_COLUMNS} FROM customers WHERE id = $1 FOR UPDATE`, [id]);
      const before = rows[0];
      if (!before) return false;

      // b) Find de felter, der faktisk er ændret, så loggen kun nævner dem.
      const changed = [];
      for (const [field, value] of Object.entries(row)) {
        // String() gør, at fx tallet 24 og teksten "24" tælles som ens, og det samme med to ens lister.
        if (String(before[field] ?? '') !== String(value ?? '')) changed.push(field);
      }

      // c) Gem alle felterne og skriv i loggen.
      await client.query(
        `UPDATE customers SET name = $1, address = $2, postal_code = $3, city = $4, district = $5, phone = $6,
           email = $7, roll = $8, months = $9, price_outside = $10, price_inside = $11, notes = $12,
           lat = $13, lng = $14, updated_at = now()
         WHERE id = $15`,
        [
          row.name, row.address, row.postal_code, row.city, row.district, row.phone, row.email, row.roll,
          row.months, row.price_outside, row.price_inside, row.notes, row.lat, row.lng, id,
        ],
      );
      // d) Er kunden flyttet til et andet rul eller en anden by, passer arbejdssedlen ikke længere.
      //    Kunden tages af sedlen og står under "Uden arbejdsseddel" i sit nye rul.
      const townBefore = before.district || before.city;
      const townAfter = row.district || row.city;
      if (before.roll !== row.roll || townBefore !== townAfter) {
        await client.query('DELETE FROM work_sheet_customers WHERE customer_id = $1', [id]);
      }
      await logChange(client, req.session.user.id, id, 'ændret', changed);
      return true;
    });
    if (!found) return res.status(404).json({ error: 'Kunden findes ikke.' });
    res.json({ customer: await findCustomer(id) });
  });

  // Slet en kunde og alle kundens oplysninger (GDPR: retten til at blive glemt).
  // Loggene bliver stående, men de indeholder kun kundens id og ingen personoplysninger.
  router.delete('/:id', async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const found = await inTransaction(async (client) => {
      const { rowCount } = await client.query('DELETE FROM customers WHERE id = $1', [id]);
      if (rowCount === 0) return false;
      await logChange(client, req.session.user.id, id, 'slettet', []);
      return true;
    });
    if (!found) return res.status(404).json({ error: 'Kunden findes ikke.' });
    res.status(204).end();
  });

  return router;
}
