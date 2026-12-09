// Lægger 250 opdigtede testkunder ind, så appen kan afprøves med lige så mange kunder som hos firmaet,
// der har 200–300 papkort, men uden rigtige kundedata.
//
//   npm run db:testkunder           tilføjer kunderne og lægger dem på arbejdssedler
//   npm run db:testkunder -- --slet  fjerner dem igen (og sedler, der bliver tomme)
//   npm run db:demodata             det samme, og fordeler sedlerne på dage og medarbejdere (se demo-data.js)
//
// Scriptet sletter intet ved oprettelse og kan derfor også bruges på serveren.
//
// Kunderne er fordelt, som chefen arbejder: hvert rul har sine byer, og en by kan gå igen i flere rul.
// I hvert rul har hver af de to medarbejdere sine egne byer, så de aldrig kører i samme by samme dag.
// En by deles i sedler på 5–7 kunder, og én seddel er en dags arbejde.
// Flauenskjold lægges med vilje ikke på en seddel, så chefen har noget at sortere.
// Sedlerne får ikke medarbejder og dag her. Det gør demo-data.js.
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

// Byerne med postnummer, postby og veje. Bystednavnet er landsbyen, hvis den ikke er postbyen.
// Vejene findes i postnummeret. Et tal efter vejen er det første husnummer, fx fordi Strandvejen
// først når Gerå omkring nummer 270.
const TOWNS = {
  Dronninglund: {
    postal: '9330', city: 'Dronninglund',
    roads: ['Stationsvej', 'Bytoften', 'Porsevej', 'Idskovvej', 'Otto Banners Vej', 'Voergårdsvej', 'Gl. Kirkvej', 'Slotsgade',
      'Ingeborg Skeels Vej', 'Stadionvej', 'Park Alle', 'Rosenbyvej', 'Voersåvej', 'Hedevigsvej', 'Slåenvej', 'Søbyggevej', 'Tryvej', 'Ørsøvej'],
  },
  Flauenskjold: { postal: '9330', city: 'Dronninglund', district: 'Flauenskjold', roads: [['Ålborgvej', 521], 'Vinkelvej', 'Svinehavevej', 'Agerstedvej'] },
  Agersted: { postal: '9330', city: 'Dronninglund', district: 'Agersted', roads: ['Agersted Byvej', 'Kærvej', 'Hedevej'] },
  Thorup: { postal: '9330', city: 'Dronninglund', district: 'Thorup', roads: ['Tolstrupvej', 'Thorup Hedevej'] },
  Dorf: { postal: '9330', city: 'Dronninglund', district: 'Dorf', roads: ['Løgtholtvej'] },
  Hjallerup: {
    postal: '9320', city: 'Hjallerup',
    roads: ['Hjallerupvej', 'Lyngdrupvej', 'Brøndlundvej', 'Sæbyvej', 'Lembvej', 'Brorsonsvej', 'Margrethevej', 'Richardsvej', 'Henriksvej',
      'Konstantinsvej', 'Vestergade', 'Granvej', 'Gravensgade', 'Nørre Alle', 'Anne Marie Vej', 'Benediktevej', 'Solsortevej', 'Klintevej', 'Allerupvej'],
  },
  Klokkerholm: { postal: '9320', city: 'Hjallerup', district: 'Klokkerholm', roads: ['Snerlevej', 'Ravnstrupvej', 'Klokkerholmvej'] },
  Ørum: { postal: '9320', city: 'Hjallerup', district: 'Ørum', roads: ['Hollenstedvej', 'Vestermarksvej'] },
  Asaa: { postal: '9340', city: 'Asaa', roads: ['Havnegade', 'Strandvejen', 'Asaa Kirkevej', 'Vestergade', 'Skelgårdsvej', 'Møllehusvej', 'Sæbyvej', 'Asåvej'] },
  Melholt: { postal: '9340', city: 'Asaa', district: 'Melholt', roads: [['Hou Engvej', 60], 'Kronborgvej', 'Hylholtvej', ['Strandvejen', 241]] },
  Gerå: { postal: '9340', city: 'Asaa', district: 'Gerå', roads: [['Strandvejen', 271]] },
};

// Rul → én liste byer pr. medarbejder: byen, antal sedler og antal kunder. En seddel er en dags arbejde.
// Fx tager den ene medarbejder Hjallerup, Klokkerholm og Ørum i 3. rul, mens den anden tager Dronninglund,
// Thorup og Asaa. Byerne står i den rækkefølge, medarbejderen kører dem.
export const ROLLS = {
  1: [
    [['Agersted', 1, 7], ['Dorf', 1, 7]],
    [['Dronninglund', 2, 14]],
  ],
  2: [
    [['Asaa', 2, 14], ['Melholt', 1, 7], ['Gerå', 1, 6]],
    [['Hjallerup', 3, 21], ['Ørum', 1, 7]],
  ],
  3: [
    [['Hjallerup', 4, 24], ['Klokkerholm', 2, 14], ['Ørum', 1, 7]],
    [['Dronninglund', 4, 24], ['Thorup', 1, 7], ['Asaa', 2, 14]],
  ],
  4: [
    [['Dronninglund', 4, 24], ['Agersted', 1, 6]],
    [['Hjallerup', 3, 19], ['Klokkerholm', 1, 7], ['Melholt', 1, 7]],
  ],
};

// Byen i 4. rul, der ikke er lagt på sedler, og nye kunder, hvor chefen endnu ikke har skrevet rul.
const LEFT_FOR_TEST = { town: 'Flauenskjold', roll: 4, count: 12 };
const MISSING_ROLL = { town: 'Dronninglund', count: 2 };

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

// Laver de 250 testkunder ud fra ROLLS og TOWNS. De gemmes i databasen af insertCustomers længere nede.
export function buildTestCustomers() {
  const groups = [];
  for (const [roll, lanes] of Object.entries(ROLLS)) {
    for (const lane of lanes) {
      for (const [town, , count] of lane) groups.push({ town, roll: Number(roll), count });
    }
  }
  groups.push({ town: LEFT_FOR_TEST.town, roll: LEFT_FOR_TEST.roll, count: LEFT_FOR_TEST.count });
  groups.push({ town: MISSING_ROLL.town, roll: null, count: MISSING_ROLL.count });

  const customers = [];
  const perTown = {};
  let i = 0;
  for (const group of groups) {
    const town = TOWNS[group.town];
    for (let n = 0; n < group.count; n++, i++) {
      // Husnumrene tælles op pr. by, så to kunder aldrig får samme adresse.
      const t = (perTown[group.town] = (perTown[group.town] ?? -1) + 1);
      const [road, first = 1] = [].concat(town.roads[t % town.roads.length]);
      const number = first + Math.floor(t / town.roads.length) * 3 + (t % 3);
      const outside = 250 + ((i * 37) % 31) * 10;
      // Hver femte kunde får også indvendig. Et par kunder skal kun have indvendig.
      const insideOnly = i % 97 === 17;
      customers.push({
        name: `${FIRST[i % FIRST.length]} ${LAST[(i + Math.floor(i / FIRST.length) * 5) % LAST.length]}`,
        address: `${road} ${number}`,
        postal_code: town.postal,
        city: town.city,
        district: town.district ?? null,
        phone: `10 ${String(10 + Math.floor(i / 100))} ${String(i % 100).padStart(2, '0')} ${String(10 + ((i * 7) % 90))}`,
        email: `testkunde${i + 1}@eksempel.dk`,
        roll: group.roll,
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

// Vej og husnummer, så "Stationsvej 9" kommer før "Stationsvej 14".
export function routeOrder(a, b) {
  const [, roadA, noA] = a.address.match(/^(.*?)\s+(\d+)/) ?? [null, a.address, 0];
  const [, roadB, noB] = b.address.match(/^(.*?)\s+(\d+)/) ?? [null, b.address, 0];
  return roadA.localeCompare(roadB, 'da') || Number(noA) - Number(noB);
}

// Sedlerne, som chefen ville lave dem: kunderne i et rul og en by i rækkefølge efter vej og husnummer,
// delt i det antal sedler, ROLLS siger. lane er den medarbejder (0 eller 1), der tager sedlen.
export function planSheets(customers) {
  const sheets = [];
  for (const [roll, lanes] of Object.entries(ROLLS)) {
    for (const [laneIndex, lane] of lanes.entries()) {
      for (const [town, count] of lane) {
        const list = [];
        for (const c of customers) {
          if (c.roll === Number(roll) && (c.district ?? c.city) === town) list.push(c);
        }
        list.sort(routeOrder);
        const size = Math.ceil(list.length / count);
        for (let s = 0; s < count; s++) {
          sheets.push({ roll: Number(roll), town, lane: laneIndex, customers: list.slice(s * size, (s + 1) * size) });
        }
      }
    }
  }
  return sheets;
}

// Lægger kunderne ind og giver hver kunde sit id fra databasen.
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

// Lægger sedlerne ind med næste ledige nummer i byen og giver hver seddel sit id.
export async function insertSheets(client, sheets) {
  for (const sheet of sheets) {
    const { rows: last } = await client.query(
      'SELECT COALESCE(MAX(number), 0) AS n FROM work_sheets WHERE roll = $1 AND district = $2',
      [sheet.roll, sheet.town],
    );
    const { rows } = await client.query(
      'INSERT INTO work_sheets (roll, district, number) VALUES ($1, $2, $3) RETURNING id',
      [sheet.roll, sheet.town, last[0].n + 1],
    );
    sheet.id = rows[0].id;
    for (let p = 0; p < sheet.customers.length; p++) {
      await client.query(
        'INSERT INTO work_sheet_customers (sheet_id, customer_id, position) VALUES ($1, $2, $3)',
        [sheet.id, sheet.customers[p].id, p + 1],
      );
    }
  }
}

// Lægger testkunderne ind og fordeler dem på sedler (npm run db:testkunder). Stopper, hvis de allerede findes.
export async function addTestCustomers(pool, encryption) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query("SELECT count(*)::int AS n FROM customers WHERE email LIKE '%@eksempel.dk'");
    if (rows[0].n > 0) throw new Error(`Der findes allerede ${rows[0].n} testkunder. Fjern dem først med --slet.`);

    const customers = buildTestCustomers();
    await insertCustomers(client, customers, encryption);
    await insertSheets(client, planSheets(customers));
    await client.query('COMMIT');
    return customers.length;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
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
