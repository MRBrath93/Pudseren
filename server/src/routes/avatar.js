// Profilbilleder: brugeren kan sætte et billede på sin egen avatar og fjerne det igen.
// Browseren gør billedet lille, før det sendes. Billedet gemmes i databasen ved brugeren.
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';

// Højst 60 kB, ligesom i databasen (migration 009). Et lille billede fylder typisk 15–30 kB.
const MAX_BYTES = 60000;

// Billedet sendes som tekst inde i JSON, fordi serveren kun tager imod ændringer som JSON.
// Det beskytter mod, at en fremmed side sender ændringer i brugerens navn (CSRF).
const avatarSchema = z.object({
  image: z
    .string()
    .max(90000)
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/, 'Billedet skal være JPEG, PNG eller WebP.'),
});

// Typen ses på filens første tegn og ikke på det, browseren påstår.
// Så kan en anden slags fil ikke gemmes som et billede.
// JPEG tjekkes først, fordi browseren altid sender JPEG.
function imageType(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.toString('latin1', 1, 4) === 'PNG') return 'image/png';
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

// Ruterne findes på /api/avatar (se app.js). Man skal være logget ind.
export function avatarRouter({ pool }) {
  const router = Router();
  router.use(requireAuth);

  // Gem et nyt billede. Man kan kun ændre sit eget billede.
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
    // Brugeren får det nye billede med det samme uden at logge ind igen.
    req.session.user.avatar = rows[0].avatar_updated_at.toISOString();
    res.json({ avatar: req.session.user.avatar });
  });

  // Fjern billedet. Så vises forbogstaverne igen.
  router.delete('/', async (req, res) => {
    await pool.query('UPDATE users SET avatar = NULL, avatar_type = NULL, avatar_updated_at = NULL WHERE id = $1', [
      req.session.user.id,
    ]);
    req.session.user.avatar = null;
    res.status(204).end();
  });

  // Vis et billede. Alle kan se deres eget billede.
  // Chefen og demobrugerne kan også se medarbejdernes billeder i ugeoversigten.
  // Beder en medarbejder om en kollegas billede, svarer serveren "findes ikke".
  // Så kan man ikke se, om kollegaen har et billede.
  router.get('/:id', async (req, res) => {
    const id = z.coerce.number().int().positive().parse(req.params.id);
    const user = req.session.user;
    const seesOthers = (user.role === 'chef' && user.twoFactor) || user.role === 'demo';
    if (id !== user.id && !seesOthers) return res.status(404).json({ error: 'Findes ikke.' });

    const { rows } = await pool.query('SELECT avatar, avatar_type FROM users WHERE id = $1 AND avatar IS NOT NULL', [id]);
    if (!rows[0]) return res.status(404).json({ error: 'Findes ikke.' });

    // Browseren må gemme billedet længe, fordi adressen skifter, når billedet skiftes.
    // "private" betyder, at kun brugerens egen browser må gemme det.
    res.set('Cache-Control', 'private, max-age=31536000, immutable');
    res.type(rows[0].avatar_type).send(rows[0].avatar);
  });

  return router;
}
