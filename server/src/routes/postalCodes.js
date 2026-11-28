// Postnumre: slår postbyen op ud fra postnummeret, så chefen ikke skal skrive den selv
// (heuristisk evaluering, fund 56). Opslaget går til Dataforsyningen, som er den officielle
// danske adresseservice, og svaret gemmes i hukommelsen, så hvert postnummer kun slås op én gang.
//
//   GET /:code   fx /9330 → { postal_code: "9330", city: "Dronninglund" }
import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../middleware/auth.js';

const DATAFORSYNINGEN = 'https://api.dataforsyningen.dk/postnumre/';

// fetchImpl kan skiftes ud i testene, så de ikke afhænger af internettet.
export function postalCodesRouter({ fetchImpl = fetch } = {}) {
  const router = Router();
  router.use(requireRole('chef'));
  const cache = new Map();

  router.get('/:code', async (req, res) => {
    const code = z.string().regex(/^\d{4}$/).parse(req.params.code);

    // Det mest sandsynlige først: postnummeret er slået op før.
    if (cache.has(code)) return res.json({ postal_code: code, city: cache.get(code) });

    let response;
    try {
      response = await fetchImpl(DATAFORSYNINGEN + code, { signal: AbortSignal.timeout(3000) });
    } catch {
      return res.status(503).json({ error: 'Postbyen kunne ikke slås op lige nu. Skriv den selv.' });
    }
    if (response.status === 404) return res.status(404).json({ error: 'Postnummeret findes ikke.' });
    if (!response.ok) return res.status(503).json({ error: 'Postbyen kunne ikke slås op lige nu. Skriv den selv.' });

    const data = await response.json();
    cache.set(code, data.navn);
    res.json({ postal_code: code, city: data.navn });
  });

  return router;
}
