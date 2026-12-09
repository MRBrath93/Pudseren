// Profilbilleder: brugeren kan lægge et billede på sin egen avatar og fjerne det igen.
// Browseren gør billedet lille, før det sendes, og det gemmes i databasen ved brugeren.
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';

// Samme grænse som i databasen (migration 009). Et billede på 256 × 256 px fylder typisk 15–30 kB.
const MAX_BYTES = 60000;

// Billedet sendes som en data-URL inde i JSON, fordi serveren kun tager imod ændringer som JSON (CSRF).
const avatarSchema = z.object({
  image: z
    .string()
    .max(90000)
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/, 'Billedet skal være JPEG, PNG eller WebP.'),
});

// Typen findes ud fra filens første bytes og ikke ud fra det, browseren skriver. Så kan en anden slags fil
// ikke gemmes som et billede. JPEG står først, fordi browseren altid sender JPEG.
function imageType(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.toString('latin1', 1, 4) === 'PNG') return 'image/png';
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export function avatarRouter({ pool }) {
  const router = Router();
  router.use(requireAuth);

  // Gem et nyt billede på den bruger, der er logget ind. Man kan kun ændre sit eget billede.
  router.put('/', async (req, res) => {
    const { image } = avatarSchema.parse(req.body);
    const bytes = Buffer.from(image.slice(image.indexOf(',') + 1), 'base64');
    if (bytes.length > MAX_BYTES) {
      return res.status(400).json({ error: 'Billedet er for stort.' });
    }
    const type = imageType(bytes);
    if (!type) {
      return res.status(400).json({ error: 'Billedet skal være JPEG, PNG eller WebP.' });
    }
    const { rows } = await pool.query(
      'UPDATE users SET avatar = $1, avatar_type = $2, avatar_updated_at = now() WHERE id = $3 RETURNING avatar_updated_at',
      [bytes, type, req.session.user.id],
    );
    // Sessionen opdateres også, så "hvem er jeg?" viser det nye billede uden et nyt login.
    req.session.user.avatar = rows[0].avatar_updated_at.toISOString();
    res.json({ avatar: req.session.user.avatar });
  });

  router.delete('/', async (req, res) => {
    await pool.query('UPDATE users SET avatar = NULL, avatar_type = NULL, avatar_updated_at = NULL WHERE id = $1', [
      req.session.user.id,
    ]);
    req.session.user.avatar = null;
    res.status(204).end();
  });

  // Vis et billede. Alle kan se deres eget. Chefen og demobrugerne kan også se medarbejdernes i ugeoversigten.
  // En medarbejder, der beder om en andens billede, får 404, så det ikke afsløres, om billedet findes.
  router.get('/:id', async (req, res) => {
    const id = z.coerce.number().int().positive().parse(req.params.id);
    const user = req.session.user;
    const seesOthers = (user.role === 'chef' && user.twoFactor) || user.role === 'demo';
    if (id !== user.id && !seesOthers) return res.status(404).json({ error: 'Findes ikke.' });

    const { rows } = await pool.query('SELECT avatar, avatar_type FROM users WHERE id = $1 AND avatar IS NOT NULL', [id]);
    if (!rows[0]) return res.status(404).json({ error: 'Findes ikke.' });

    // Adressen skifter, når billedet skiftes (?v=…), så browseren må gemme det længe, men kun for sig selv.
    res.set('Cache-Control', 'private, max-age=31536000, immutable');
    res.type(rows[0].avatar_type).send(rows[0].avatar);
  });

  return router;
}
