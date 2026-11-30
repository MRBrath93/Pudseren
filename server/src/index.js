import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createPool } from './db.js';

const config = loadConfig();
const pool = createPool(config.databaseUrl);
const app = createApp({ pool, config });

// Serveren lytter kun på localhost. Udefra kommer man kun ind gennem Nginx, som står for HTTPS.
app.listen(config.port, '127.0.0.1', () => {
  console.log(`Serveren kører på http://localhost:${config.port}`);
});
