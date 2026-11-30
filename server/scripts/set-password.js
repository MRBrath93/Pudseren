// Giver en bruger, der findes, en ny adgangskode, fx når en medarbejder har glemt sin.
// Brug: npm run user:password
// Brugeren bliver logget ud alle steder, så den gamle adgangskode ikke kan bruges mere.
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { createPool } from '../src/db.js';
import { hashPassword, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '../src/lib/password.js';
import { askHidden } from './ask-hidden.js';

const pool = createPool(process.env.DATABASE_URL);

try {
  const rl = readline.createInterface({ input: stdin, output: stdout });
  const email = (await rl.question('E-mail: ')).trim().toLowerCase();
  rl.close();

  const { rows } = await pool.query('SELECT id, name FROM users WHERE email = $1', [email]);
  if (!rows[0]) throw new Error('Der findes ingen bruger med den e-mail.');
  console.log(`Ny adgangskode til ${rows[0].name}.`);

  const password = await askHidden(`Adgangskode (mindst ${MIN_PASSWORD_LENGTH} tegn, vises ikke): `);
  const repeat = await askHidden('Gentag adgangskode: ');
  if (password.length < MIN_PASSWORD_LENGTH) throw new Error(`Adgangskoden skal være mindst ${MIN_PASSWORD_LENGTH} tegn.`);
  if (password.length > MAX_PASSWORD_LENGTH) throw new Error(`Adgangskoden må højst være ${MAX_PASSWORD_LENGTH} tegn.`);
  if (password !== repeat) throw new Error('De to adgangskoder er ikke ens.');

  await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await hashPassword(password), rows[0].id]);
  // Log brugeren ud alle steder. Sessionen gemmer brugerens id i sess.user.id.
  await pool.query(`DELETE FROM "session" WHERE (sess -> 'user' ->> 'id')::int = $1`, [rows[0].id]);
  console.log('Adgangskoden er skiftet, og brugeren er logget ud alle steder.');
} catch (error) {
  console.error(`Fejl: ${error.message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
