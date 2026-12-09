// Starter serveren. Indstillingerne læses fra .env (config.js), og selve appen bygges i app.js.
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createPool } from './db.js';

const config = loadConfig();
const pool = createPool(config.databaseUrl);
const app = createApp({ pool, config });

// Serveren lytter kun på localhost. Udefra kommer man kun ind gennem Nginx, som står for HTTPS.
// Express 5 giver en fejl med til funktionen, fx hvis porten allerede er i brug. Så stopper serveren med en besked.
app.listen(config.port, '127.0.0.1', (error) => {
  if (error) throw error;
  console.log(`Serveren kører på http://localhost:${config.port}`);
});
