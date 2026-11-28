// Vagter (middleware): små funktioner, der står foran en rute og bestemmer, om forespørgslen må komme videre.
// Kalder vagten next(), kører ruten. Svarer vagten selv, kører ruten aldrig.
// Vagterne læser kun sessionen på serveren, så browseren kan ikke selv ændre, hvem den er, eller hvilken rolle den har.

// ════════ Vagt 1: Er du logget ind? (chefen og medarbejderne) ════════
// Står der en bruger i sessionen, går forespørgslen videre. Ellers 401.
export function requireAuth(req, res, next) {
  if (req.session.user) return next();
  res.status(401).json({ error: 'Du skal være logget ind.' });
}

// ════════ Vagt 2: Har du den rigtige rolle? ════════
// Bruges fx som requireRole('chef') foran alle kunderuter, så kun chefen kan se kunder og nøglekoder. Rollen tjekkes på serveren ved hvert eneste kald. At en side er skjult i brugerfladen, beskytter ikke noget i sig selv.
export function requireRole(...roles) {
  return (req, res, next) => {
    const user = req.session.user;

    // ── 2A: Logget ind og har den rigtige rolle ──
    // Det mest sandsynlige tilfælde står først.
    if (user && roles.includes(user.role)) {
      // a) Chefen kan se alle kunder og nøglekoder, så han skal have to-faktor slået til, før han får adgang. Brugerfladen ser koden TWO_FACTOR_SETUP_REQUIRED og sender ham til opsætningen af to-faktor.
      if (user.role === 'chef' && !user.twoFactor) {
        return res.status(403).json({ error: 'Slå to-faktor til først.', code: 'TWO_FACTOR_SETUP_REQUIRED' });
      }
      // b) Alt i orden: gå videre til ruten.
      return next();
    }

    // ── 2B: Demobrugeren → må se chefens sider, men ikke ændre noget ──
    // Demobrugeren har ingen to-faktor, så den må kun læse. Alt andet end GET afvises.
    if (user && user.role === 'demo' && roles.includes('chef')) {
      if (req.method === 'GET') return next();
      return res.status(403).json({ error: 'Demobrugeren kan kun se, ikke ændre.', code: 'DEMO_READ_ONLY' });
    }

    // ── 2C: Ikke logget ind → 401 ("jeg ved ikke, hvem du er") ──
    if (!user) return res.status(401).json({ error: 'Du skal være logget ind.' });

    // ── 2D: Logget ind, men forkert rolle, fx en medarbejder, der prøver at se kundelisten → 403 ──
    res.status(403).json({ error: 'Du har ikke adgang til dette.' });
  };
}

// ════════ Vagt 3: Er ændringen sendt som JSON? (beskytter mod Cross-Site Request Forgery) ════════
// CSRF: en fremmed hjemmeside i en anden fane prøver at få chefens browser til at sende fx "slet kunde 12" i hans navn.
// En almindelig formular på en fremmed side kan ikke sende JSON, så den bliver afvist her. Prøver siden i stedet at sende JSON med JavaScript, skal browseren først spørge serveren om lov (preflight), og det får andre sider ikke.
// Sammen med SameSite=Strict-cookien er der to lag: fejler det ene, stopper det andet angrebet.
// Kun POST, PUT og PATCH tjekkes. At hente data (GET) ændrer ingenting, og DELETE kan en formular slet ikke sende,
export function requireJson(req, res, next) {
  const changesData = req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH';
  if (!changesData || req.is('application/json')) return next();
  res.status(415).json({ error: 'Forespørgslen skal sendes som JSON.' });
}

// ════════ Vagt 4: Ikke for demobrugeren ════════
// Bruges foran ruter, som demobrugeren slet ikke må bruge, heller ikke til at se, fx visning af nøglekoder.
export function denyDemo(req, res, next) {
  if (req.session.user?.role !== 'demo') return next();
  res.status(403).json({ error: 'Demobrugeren kan ikke se nøglekoder.', code: 'DEMO_READ_ONLY' });
}
