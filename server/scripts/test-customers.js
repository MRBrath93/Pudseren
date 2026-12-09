// Lægger 80 opdigtede testkunder ind, så chefen og medarbejderen kan teste appen uden rigtige kundedata.
//
//   npm run db:testkunder           tilføjer de 80 kunder og lægger de fleste på arbejdssedler
//   npm run db:testkunder -- --slet  fjerner dem igen (og sedler, der bliver tomme)
//
// Forskellen fra db:seed: seed sletter ALT først og må derfor aldrig køre mod produktionen.
// Dette script sletter intet ved oprettelse og kan derfor bruges på serveren før testene.
// Kunderne lægges på arbejdssedler, som chefen ville gøre: kunderne i samme by på samme seddel,
// i rækkefølge efter vej og husnummer, og højst 12 på en seddel, så en stor by deles i flere sedler.
// Flauenskjold lægges med vilje ikke på en seddel, så chefen har noget at sortere under testen.
// Sedlerne får ikke medarbejder og dag. Det er også en opgave i testen.
//
// Alle testkunder har en e-mail, der ender på @eksempel.dk. Det er sådan, de kendes igen ved --slet,
// så rigtige kunder aldrig bliver ramt.
//
// Navnene er opdigtede, husnumrene er tilfældige, og telefonnumrene starter med 10,
// som ikke bruges til almindelige numre i Danmark.
import { fileURLToPath } from 'node:url';
import { createPool } from '../src/db.js';
import { createEncryption } from '../src/lib/encryption.js';

const FIRST = ['Anne', 'Bo', 'Camilla', 'Dorte', 'Erik', 'Freja', 'Gitte', 'Henrik', 'Ida', 'Jens', 'Karin', 'Lars', 'Mette', 'Niels', 'Ole', 'Pia', 'Rasmus', 'Susanne', 'Torben', 'Ulla', 'Vagn', 'Winnie', 'Allan', 'Birgit', 'Claus', 'Dennis', 'Ellen', 'Finn', 'Grethe', 'Hans'];
const LAST = ['Jensen', 'Nielsen', 'Hansen', 'Pedersen', 'Andersen', 'Christensen', 'Larsen', 'Sørensen', 'Rasmussen', 'Jørgensen', 'Madsen', 'Kristensen', 'Olsen', 'Thomsen', 'Poulsen', 'Kjær', 'Mortensen', 'Bak'];

// Område → rul, postnummer, postby, evt. bystednavn og veje. Antallet giver 80 i alt.
const AREAS = [
  { count: 24, roll: 4, postal: '9330', city: 'Dronninglund', roads: ['Stationsvej', 'Bytoften', 'Porsevej', 'Idskovvej', 'Otto Banners Vej', 'Voergårdsvej', 'Gl. Kirkvej'] },
  { count: 10, roll: 4, postal: '9330', city: 'Dronninglund', district: 'Flauenskjold', roads: ['Agerstedvej', 'Thorup Hedevej', 'Flauenskjoldvej'] },
  { count: 10, roll: 1, postal: '9330', city: 'Dronninglund', district: 'Agersted', roads: ['Agersted Byvej', 'Kærvej', 'Hedevej'] },
  { count: 16, roll: 3, postal: '9320', city: 'Hjallerup', roads: ['Hjallerupvej', 'Lyngdrupvej', 'Brøndlundvej', 'Sæbyvej', 'Lembvej'] },
  { count: 8, roll: 3, postal: '9320', city: 'Hjallerup', district: 'Klokkerholm', roads: ['Hollenstedvej', 'Ravnstrupvej', 'Klokkerholmvej'] },
  { count: 12, roll: 2, postal: '9340', city: 'Asaa', roads: ['Havnegade', 'Strandvejen', 'Asaa Kirkevej', 'Vestergade'] },
];

// Måneder. 85 % af kunderne pudses hver måned, ligesom hos firmaet i dag.
// Resten pudses sjældnere, så chefen kan se, at de bliver sorteret fra i de måneder, de ikke skal pudses.
const EVERY_MONTH = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const OTHER_PATTERNS = [
  [3, 6, 9, 12],
  [1, 3, 5, 7, 9, 11],
  [4, 8],
];

// 17 af hver 20 kunder (85 %) pudses hver måned.
function monthsFor(i) {
  return i % 20 < 17 ? EVERY_MONTH : OTHER_PATTERNS[i % OTHER_PATTERNS.length];
}

const NOTES = [
  'Hund i haven. Luk lågen efter dig.',
  'Ring på ved bagdøren.',
  'Pas på blomsterkasserne under vinduerne.',
  'Udestuen på bagsiden skal også pudses.',
  'Stigen kan stå ved garagen.',
];

const KEY_LOCATIONS = ['Under urtepotten ved bagdøren', 'I nøgleboksen ved garagen', 'Bag skuret, på krogen'];

export function buildTestCustomers() {
  const customers = [];
  let i = 0;
  for (const area of AREAS) {
    for (let n = 0; n < area.count; n++, i++) {
      const outside = 250 + ((i * 37) % 31) * 10;
      // Hver femte kunde får også indvendig. To kunder skal kun have indvendig.
      const insideOnly = i === 17 || i === 63;
      customers.push({
        name: `${FIRST[i % FIRST.length]} ${LAST[(i * 7) % LAST.length]}`,
        address: `${area.roads[n % area.roads.length]} ${3 + ((i * 13) % 60)}`,
        postal_code: area.postal,
        city: area.city,
        district: area.district ?? null,
        phone: `10 ${String(10 + (i % 90)).padStart(2, '0')} ${String(20 + ((i * 3) % 80)).padStart(2, '0')} ${String(30 + ((i * 7) % 70)).padStart(2, '0')}`,
        email: `testkunde${i + 1}@eksempel.dk`,
        // To kunder mangler rul, så filteret "Mangler oplysninger" har noget at vise.
        roll: i === 5 || i === 48 ? null : area.roll,
        months: monthsFor(i),
        price_outside: insideOnly ? null : outside,
        price_inside: insideOnly ? outside - 50 : i % 5 === 0 ? outside - 50 : null,
        notes: i % 6 === 0 ? NOTES[(i / 6) % NOTES.length] : null,
        key_code: i % 8 === 3 ? String(1000 + ((i * 271) % 9000)) : null,
        key_location: i % 8 === 3 ? KEY_LOCATIONS[i % KEY_LOCATIONS.length] : null,
      });
    }
  }
  return customers;
}

// Lægger kunderne ind og giver hver kunde sit id fra databasen. Bruges også af demo-data.js.
export async function insertCustomers(client, customers, encryption) {
  for (const c of customers) {
    const { rows } = await client.query(
      `INSERT INTO customers (name, address, postal_code, city, district, phone, email, roll, months,
         price_outside, price_inside, notes, key_code_enc, key_location_enc)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING id`,
      [
        c.name, c.address, c.postal_code, c.city, c.district, c.phone, c.email, c.roll, c.months,
        c.price_outside, c.price_inside, c.notes, encryption.encrypt(c.key_code ?? ''), encryption.encrypt(c.key_location ?? ''),
      ],
    );
    c.id = rows[0].id;
  }
}

export async function addTestCustomers(pool, encryption) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query("SELECT count(*)::int AS n FROM customers WHERE email LIKE '%@eksempel.dk'");
    if (rows[0].n > 0) throw new Error(`Der findes allerede ${rows[0].n} testkunder. Fjern dem først med --slet.`);

    const customers = buildTestCustomers();
    await insertCustomers(client, customers, encryption);
    await addTestSheets(client);
    await client.query('COMMIT');
    return customers.length;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// Byer, der ikke lægges på sedler, så chefen kan prøve at lave dem selv under testen.
const LEFT_FOR_TEST = ['Flauenskjold'];
const MAX_PER_SHEET = 12;

// Vej og husnummer, så "Stationsvej 9" kommer før "Stationsvej 14".
export function routeOrder(a, b) {
  const [, roadA, noA] = a.address.match(/^(.*?)\s+(\d+)/) ?? [null, a.address, 0];
  const [, roadB, noB] = b.address.match(/^(.*?)\s+(\d+)/) ?? [null, b.address, 0];
  return roadA.localeCompare(roadB, 'da') || Number(noA) - Number(noB);
}

async function addTestSheets(client) {
  const { rows } = await client.query(
    `SELECT id, address, roll, COALESCE(district, city) AS town FROM customers
     WHERE email LIKE '%@eksempel.dk' AND roll IS NOT NULL`,
  );

  // Rul og by → kunderne i byen.
  const towns = new Map();
  for (const c of rows) {
    if (LEFT_FOR_TEST.includes(c.town)) continue;
    const key = `${c.roll}|${c.town}`;
    if (!towns.has(key)) towns.set(key, []);
    towns.get(key).push(c);
  }

  for (const list of towns.values()) {
    list.sort(routeOrder);
    const { roll, town } = list[0];
    // Del byen i lige store sedler, fx 23 kunder → 12 + 11.
    const sheetCount = Math.ceil(list.length / MAX_PER_SHEET);
    const size = Math.ceil(list.length / sheetCount);
    const { rows: numbers } = await client.query(
      'SELECT COALESCE(MAX(number), 0) AS last FROM work_sheets WHERE roll = $1 AND district = $2',
      [roll, town],
    );
    for (let s = 0; s < sheetCount; s++) {
      const { rows: sheet } = await client.query(
        'INSERT INTO work_sheets (roll, district, number) VALUES ($1, $2, $3) RETURNING id',
        [roll, town, numbers[0].last + s + 1],
      );
      const part = list.slice(s * size, (s + 1) * size);
      for (let p = 0; p < part.length; p++) {
        await client.query(
          'INSERT INTO work_sheet_customers (sheet_id, customer_id, position) VALUES ($1, $2, $3)',
          [sheet[0].id, part[p].id, p + 1],
        );
      }
    }
  }
}

// Fjerner kun kunder med en @eksempel.dk-adresse, og derefter sedler, der står tomme tilbage.
export async function removeTestCustomers(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rowCount } = await client.query("DELETE FROM customers WHERE email LIKE '%@eksempel.dk'");
    await client.query('DELETE FROM work_sheets ws WHERE NOT EXISTS (SELECT 1 FROM work_sheet_customers w WHERE w.sheet_id = ws.id)');
    await client.query('COMMIT');
    return rowCount;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pool = createPool(process.env.DATABASE_URL);
  try {
    if (process.argv.includes('--slet')) {
      console.log(`Fjernede ${await removeTestCustomers(pool)} testkunder.`);
    } else {
      console.log(`Lagde ${await addTestCustomers(pool, createEncryption(process.env.ENCRYPTION_KEY))} testkunder ind.`);
    }
  } catch (error) {
    console.error(`Fejl: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
