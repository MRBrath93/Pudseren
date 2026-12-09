// Postnumre: slår postbyen op ud fra postnummeret, så chefen ikke skal skrive den selv
// (heuristisk evaluering, fund 56).
//
// Listen ligger i appen (src/data/postnumre.json) i stedet for at blive hentet udefra.
// Dataforsyningens adresse-API (DAWA), som appen brugte før, er lukket i 2026. En fast liste virker
// altid, svarer med det samme og sender ikke chefens opslag til en anden server. Postnumre ændrer sig
// sjældent, og postbyen kan altid rettes i hånden. Kilde: npm-pakken "postnumre" (CC0, fri brug).
//
//   GET /:code   fx /9330 → { postal_code: "9330", city: "Dronninglund" }
import { Router } from 'express';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { requireRole } from '../middleware/auth.js';

const POSTNUMRE = JSON.parse(readFileSync(new URL('../data/postnumre.json', import.meta.url), 'utf8'));

// Postbyen for et postnummer, eller null, hvis det ikke findes.
// København og Frederiksberg C har hver mange postnumre (fx 1050–1499), så de er intervaller.
function cityFor(code) {
  const n = Number(code);
  // Det mest sandsynlige først: et almindeligt postnummer fra listen.
  if (n >= 2000) return POSTNUMRE[code] ?? null;
  if (n >= 1800) return 'Frederiksberg C';
  if (n >= 1500) return 'København V';
  if (n >= 1000) return 'København K';
  return null;
}

// Ruterne sættes på /api/postal-codes i app.js. Kun chefen bruger dem, når han opretter eller retter en kunde.
export function postalCodesRouter() {
  const router = Router();
  router.use(requireRole('chef'));

  // Postbyen for et postnummer, fx 9330 → Dronninglund. 404, hvis postnummeret ikke findes.
  router.get('/:code', (req, res) => {
    const code = z.string().regex(/^\d{4}$/).parse(req.params.code);
    const city = cityFor(code);
    if (!city) return res.status(404).json({ error: 'Postnummeret findes ikke.' });
    res.json({ postal_code: code, city });
  });

  return router;
}
